#!/usr/bin/env node
// Import the VFDA data-collection workbook into Supabase: locations (the 20 fields of SC-35), their authority
// contacts and one approved photo each, through the same database functions as SC-35 and SC-34.
//
// Usage: node --env-file=.env scripts/import-vfda-data.mjs <workbook.xlsx> <photo folder> [--dry-run]
//          [--verify-contacts] [--staff-email <email>] [--force]
//   SUPABASE_DB_URL (exported in the terminal, never in a file) for the database; NEXT_PUBLIC_SUPABASE_URL and
//   SUPABASE_SECRET_KEY (.env) for the bucket public-media. --staff-email: the vfda_staff or admin account that saves,
//   verifies and approves (required to write). --force: as scripts/seed-supabase.mjs, for a project other than the
//   linked cinematch-dev.
//
// What it does, per row of "Mẫu nhập Location" (from row 7; the "VÍ DỤ" row is skipped):
//   - upserts the location by slug (the slug column of "Mẫu nhập Ảnh" whose name_en matches, else made from name_en)
//     with app_admin_save_location: a new one is created awaiting its contact, a changed one gets only the changed
//     fields; each call writes its audit row (location.create / location.update / location.availability);
//   - stores the authority contact with app_admin_save_contact when it differs (it clears the verification, D4);
//   - with --verify-contacts: verifies the contact as the staff account (app_admin_verify_contact, audit
//     location.contact_verify), then publishes with app_admin_publish_location, where the trigger of M3 BR-004 checks
//     the verified contact (audit location.publish).
// Per row of "Mẫu nhập Ảnh": the file named in "Tên file / image_url" (.jpg or .jpeg) is shrunk with
//   `sips -Z 1600 -s formatOptions 80` into the temporary folder, uploaded to public-media at locations/<slug>/01.jpg,
//   stored in location_image with image_source and usage_right as written in the sheet, and approved through the
//   moderation queue (app_decide_moderation; the trigger writes content.approve for the staff account).
// Running it again changes nothing that is already in place. The workbook JSON lives in a temporary folder of the
// operating system and is removed at the end; contact details are never printed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import pg from 'pg';
import { createClient } from '@supabase/supabase-js';
import { guardDatabaseUrl } from './lib/seed-plan.mjs';
import { maskSecrets } from './lib/seed-db.mjs';
import {
  parseArgs, provinceIndex, imageRows, locationFromRow, changedFields, contactChanged, objectPath, publicImageUrl,
  resolvePhoto, formatReport, emptyReport, normName, PUBLIC_BUCKET
} from './lib/vfda-import.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const EXTRACT = path.join(ROOT, 'scripts/lib/vfda-extract.py');
const dbUrl = process.env.SUPABASE_DB_URL || '';
const mask = (m) => maskSecrets(m, dbUrl).split(process.env.SUPABASE_SECRET_KEY || '\u0000').join('***');

function fail(message) {
  console.error(`✗ ${mask(message)}`);
  process.exit(1);
}

const args = parseArgs(process.argv.slice(2));
if (!args.ok) fail(`${args.error}\nusage: node --env-file=.env scripts/import-vfda-data.mjs <workbook.xlsx> <photo folder> [--dry-run] [--verify-contacts] [--staff-email <email>]`);
if (!fs.existsSync(args.xlsx)) fail(`workbook not found: ${args.xlsx}`);
if (!fs.existsSync(args.photos) || !fs.statSync(args.photos).isDirectory()) fail(`photo folder not found: ${args.photos}`);

// ---- 1. Workbook → JSON in a temporary folder (python3 + openpyxl; uv provides openpyxl when python3 lacks it) ----
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cinematch-vfda-'));
const cleanup = () => fs.rmSync(tmp, { recursive: true, force: true });
process.on('exit', cleanup);

function extract() {
  const out = path.join(tmp, 'workbook.json');
  let run = spawnSync('python3', ['-I', EXTRACT, args.xlsx, out], { encoding: 'utf8' });
  if (run.status === 3) {
    console.log('  python3 has no openpyxl: running the same reader through `uv run --with openpyxl`');
    run = spawnSync('uv', ['run', '--quiet', '--no-project', '--with', 'openpyxl', 'python', '-I', EXTRACT, args.xlsx, out], { encoding: 'utf8' });
  }
  if (run.error || run.status !== 0) fail(`cannot read the workbook: ${(run.stderr || run.error?.message || '').trim()}`);
  return JSON.parse(fs.readFileSync(out, 'utf8'));
}

const sheets = extract();
const provinces = provinceIndex(sheets.provinces);
const images = imageRows(sheets.images);
const report = emptyReport();
const rows = sheets.locations.map((r) => locationFromRow(r, { provinces, images }));
console.log(`→ workbook: ${rows.length} location rows, ${images.length} photo rows, ${new Set([...provinces.values()].map((p) => p.province_id)).size} provinces`);

const ok = [];
for (const r of rows) {
  if (r.errors.length) report.errors.push({ sheet: 'Mẫu nhập Location', row: r.row, slug: r.slug, reason: r.errors.join('; ') });
  else ok.push(r);
  if (!r.errors.length && r.slugFrom === 'name_en') report.notices.push(`Location row ${r.row}: no photo row for "${r.fields.name_en}", slug made from name_en: ${r.slug}`);
  if (!r.errors.length && r.contactErrors.length) report.errors.push({ sheet: 'Mẫu nhập Location', row: r.row, slug: r.slug, reason: `contact not stored: ${r.contactErrors.join('; ')}` });
}
const seen = new Map();
for (const r of ok) {
  if (seen.has(r.slug)) report.errors.push({ sheet: 'Mẫu nhập Location', row: r.row, slug: r.slug, reason: `same slug as row ${seen.get(r.slug)}: kept the first` });
  else seen.set(r.slug, r.row);
}
const locations = ok.filter((r) => seen.get(r.slug) === r.row);
const bySlug = new Map(locations.map((r) => [r.slug, r]));
const byName = new Map(locations.map((r) => [normName(r.fields.name_en), r]));

// ---- 2. Photos: the file of each row, shrunk into the temporary folder -------------------------------------------
const photoJobs = [];
const perSlug = new Map();
for (const img of images) {
  const loc = (img.slug && bySlug.get(img.slug.trim())) || byName.get(normName(img.name_en));
  const fail2 = (reason) => report.errors.push({ sheet: 'Mẫu nhập Ảnh', row: img.row, slug: img.slug, reason });
  if (!loc) { fail2(`no imported location with name_en "${img.name_en ?? ''}" or slug "${img.slug ?? ''}"`); continue; }
  if (!img.image_source || !img.usage_right) { fail2('image_source and usage_right are both required'); continue; }
  const found = resolvePhoto(args.photos, img.file, (p) => fs.existsSync(p) && fs.statSync(p).isFile());
  if (found.error) { fail2(found.error); continue; }
  const n = (perSlug.get(loc.slug) || 0) + 1;
  perSlug.set(loc.slug, n);
  const object = objectPath(loc.slug, n);
  const small = path.join(tmp, `${loc.slug}-${String(n).padStart(2, '0')}.jpg`);
  try {
    execFileSync('sips', ['-Z', '1600', '-s', 'format', 'jpeg', '-s', 'formatOptions', '80', found.file, '--out', small], { stdio: 'pipe' });
  } catch (err) {
    fail2(`sips could not shrink the photo: ${String(err.stderr || err.message).trim().split('\n').pop()}`);
    continue;
  }
  photoJobs.push({ row: img.row, slug: loc.slug, object, small, image_source: img.image_source, usage_right: img.usage_right });
}

// ---- 3. Database and bucket --------------------------------------------------------------------------------------
if (args.dryRun && !dbUrl) {
  report.offline = { locations: locations.length, photos: photoJobs.length };
  for (const line of formatReport(report, { dryRun: true })) console.log(line);
  process.exit(report.errors.length ? 2 : 0);
}

const linked = {
  projectRef: fs.existsSync(path.join(ROOT, 'supabase/.temp/project-ref')) ? fs.readFileSync(path.join(ROOT, 'supabase/.temp/project-ref'), 'utf8').trim() : null,
  projectName: fs.existsSync(path.join(ROOT, 'supabase/.temp/linked-project.json'))
    ? JSON.parse(fs.readFileSync(path.join(ROOT, 'supabase/.temp/linked-project.json'), 'utf8')).name : null
};
const guard = guardDatabaseUrl(dbUrl, { ...linked, force: args.force });
if (!guard.ok) fail(guard.reason);
console.log(`→ ${guard.masked} (${guard.reason})${args.dryRun ? ' — dry run, read only' : ''}`);

const client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
client.on('error', (err) => fail(`connection lost: ${err.message}`));
try { await client.connect(); } catch (err) { fail(`cannot connect: ${err.message}`); }
const one = async (sql, params = []) => (await client.query(sql, params)).rows[0] ?? null;

let staff = null;
if (args.staffEmail) {
  staff = await one('SELECT user_id, role, account_status FROM public.user_account WHERE lower(email) = lower($1)', [args.staffEmail]);
  if (!staff) fail('--staff-email: no account with this e-mail');
  if (!['vfda_staff', 'admin'].includes(staff.role) || (staff.account_status && staff.account_status !== 'active')) {
    fail('--staff-email: the account must be an active vfda_staff or admin account');
  }
}
const dbProvinces = new Map((await client.query('SELECT province_id, name FROM public.province')).rows.map((p) => [Number(p.province_id), p.name]));
for (const p of new Set(provinces.values())) {
  if (dbProvinces.get(p.province_id) !== p.name) {
    report.notices.push(`"Danh mục tỉnh" province ${p.province_id} "${p.name}" is "${dbProvinces.get(p.province_id) ?? 'missing'}" in the database`);
  }
}

/** One transaction acting as the staff account: auth.uid() of the SC-35 functions is the staff user. */
async function asStaff(work) {
  await client.query(args.dryRun ? 'BEGIN READ ONLY' : 'BEGIN');
  try {
    if (staff) {
      const claims = JSON.stringify({ sub: staff.user_id, role: 'authenticated' });
      await client.query("SELECT set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true)", [claims, staff.user_id]);
    }
    const result = await work();
    await client.query(args.dryRun ? 'ROLLBACK' : 'COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  }
}
const rpc = async (fn, params) => (await one(`SELECT public.${fn}(${params.map((_, i) => `$${i + 1}`).join(', ')}) AS r`, params)).r;

const ids = new Map();
for (const r of locations) {
  try {
    await asStaff(async () => {
      const current = await one('SELECT * FROM public.location WHERE slug = $1', [r.slug]);
      let id = current?.location_id ?? null;
      if (!current) {
        if (!args.dryRun) id = (await rpc('app_admin_save_location', [null, r.slug, JSON.stringify(r.fields)])).location_id;
        report.created.push(r.slug);
      } else {
        const changed = changedFields(current, r.fields);
        if (Object.keys(changed).length) {
          if (!args.dryRun) await rpc('app_admin_save_location', [id, r.slug, JSON.stringify(changed)]);
          report.updated.push(`${r.slug} (${Object.keys(changed).join(', ')})`);
        } else report.unchanged.push(r.slug);
      }
      ids.set(r.slug, id);
      if (!r.contact) return;

      const stored = id ? await one('SELECT * FROM public.authority_contact WHERE location_id = $1', [id]) : null;
      let verified = stored?.contact_verified === true;
      if (contactChanged(stored, r.contact)) {
        if (!args.dryRun) await rpc('app_admin_save_contact', [id, JSON.stringify(r.contact)]);
        report.contactsSaved.push(r.slug);
        verified = false;
      }
      if (!args.verifyContacts) return;
      if (!verified) {
        if (!args.dryRun) await rpc('app_admin_verify_contact', [id]);
        report.contactsVerified.push(r.slug);
      }
      if (current?.intake_status !== 'published') {
        if (!args.dryRun) {
          const answer = await rpc('app_admin_publish_location', [id]);
          if (answer?.error) throw new Error(`not published: ${answer.error}`);
        }
        report.published.push(r.slug);
      }
    });
  } catch (err) {
    report.errors.push({ sheet: 'Mẫu nhập Location', row: r.row, slug: r.slug, reason: mask(err.message) });
    ids.delete(r.slug);
  }
}

// ---- 4. Photos: bucket, location_image, moderation approval ------------------------------------------------------
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const secret = process.env.SUPABASE_SECRET_KEY || '';
let storage = null;
if (photoJobs.length && !args.dryRun) {
  if (!supabaseUrl || !secret) fail('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (.env) are needed to upload the photos');
  // public-media: a public bucket of JPEG photos (≤ 5 MB), made once, the way the migrations make the other buckets
  await client.query(`INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
                      VALUES ($1, $1, true, 5242880, '{image/jpeg}') ON CONFLICT (id) DO NOTHING`, [PUBLIC_BUCKET]);
}
const bucket = photoJobs.length ? await one('SELECT public FROM storage.buckets WHERE id = $1', [PUBLIC_BUCKET]) : null;
if (bucket && !bucket.public) fail(`the bucket ${PUBLIC_BUCKET} exists but is not public: photos would not show`);
if (bucket && supabaseUrl && secret) {
  // A dry run only lists the bucket (read); it never uploads
  storage = createClient(supabaseUrl, secret, { auth: { persistSession: false, autoRefreshToken: false } }).storage.from(PUBLIC_BUCKET);
}

for (const job of photoJobs) {
  const locationId = ids.get(job.slug);
  if (!locationId && !args.dryRun) { report.errors.push({ sheet: 'Mẫu nhập Ảnh', row: job.row, slug: job.slug, reason: 'its location was not saved' }); continue; }
  const url = publicImageUrl(supabaseUrl || 'https://<project>.supabase.co', job.object);
  try {
    const bytes = fs.readFileSync(job.small);
    if (storage) {
      const folder = job.object.slice(0, job.object.lastIndexOf('/'));
      const name = job.object.slice(job.object.lastIndexOf('/') + 1);
      const { data: listed, error: listError } = await storage.list(folder, { search: name });
      if (listError) throw new Error(`storage: ${listError.message}`);
      const existing = (listed || []).find((o) => o.name === name);
      if (existing && Number(existing.metadata?.size) === bytes.length) report.photosKept.push(job.object);
      else if (args.dryRun) report.uploaded.push(`${job.object} (would upload)`);
      else {
        const { error } = await storage.upload(job.object, bytes, { contentType: 'image/jpeg', upsert: true, cacheControl: '86400' });
        if (error) throw new Error(`upload: ${error.message}`);
        report.uploaded.push(job.object);
      }
    } else report.uploaded.push(`${job.object} (would upload)`);

    await asStaff(async () => {
      const current = await one('SELECT image_url, location_id, image_source, usage_right, status FROM public.location_image WHERE image_url = $1', [url]);
      if (args.dryRun) { if (current?.status !== 'approved') report.approved.push(job.object); return; }
      if (!current) {
        await client.query(`INSERT INTO public.location_image (image_url, location_id, image_source, usage_right, status)
                            VALUES ($1, $2, $3, $4, 'pending')`, [url, locationId, job.image_source, job.usage_right]);
      } else if (current.image_source !== job.image_source || current.usage_right !== job.usage_right || current.location_id !== locationId) {
        await client.query('UPDATE public.location_image SET location_id = $2, image_source = $3, usage_right = $4 WHERE image_url = $1',
          [url, locationId, job.image_source, job.usage_right]);
        await client.query(`INSERT INTO public.audit_log (audit_log_id, action, admin_id, target_id, logged_at)
                            VALUES (gen_random_uuid(), 'location.update', $1, $2, now())`, [staff.user_id, locationId]);
        report.notices.push(`${job.object}: source or usage right updated`);
      }
      if (current?.status === 'approved') return;
      // The SC-34 path: a pending item in the moderation queue, then the staff decision (audit content.approve)
      let item = await one(`SELECT content_id FROM public.moderation_item
                             WHERE content_type = 'location_image' AND location_image_id = $1 AND content_status = 'pending'
                             ORDER BY submitted_at DESC LIMIT 1`, [url]);
      if (!item) {
        item = await one(`INSERT INTO public.moderation_item (content_id, content_type, location_image_id, submitted_by, submitted_at, content_status)
                          VALUES (gen_random_uuid(), 'location_image', $1, $2, now(), 'pending') RETURNING content_id`, [url, staff.user_id]);
      }
      await rpc('app_decide_moderation', [item.content_id, 'approved', null]);
      report.approved.push(job.object);
    });
  } catch (err) {
    report.errors.push({ sheet: 'Mẫu nhập Ảnh', row: job.row, slug: job.slug, reason: mask(err.message) });
  }
}

await client.end();
for (const line of formatReport(report, { dryRun: args.dryRun })) console.log(line);
process.exitCode = report.errors.length ? 2 : 0;
