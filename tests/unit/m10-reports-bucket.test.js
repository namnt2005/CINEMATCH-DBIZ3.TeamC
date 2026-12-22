import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// T114 (specs/010-m10-backoffice, Phase 9): the private bucket vfda-reports for the quarterly report PDFs (FR-007,
// research R6, R11). Decision of Nam Tran (22/12/2026): a new migration, made the way M4 and M5 make their buckets,
// with an access policy: only vfda_staff and admin read and write, through the SECURITY DEFINER role check
// app.has_role; nothing for anon or the public.
// Static checks always run. The PostgreSQL run needs PGlite, which is not a project dependency: it runs only when
// M10_PGLITE points to an installed @electric-sql/pglite folder (as in tests/unit/m10-migration-reports.test.js).
const FILE = path.join('supabase', 'migrations', '20261222000200_m10_reports_bucket.sql');
const MIGRATIONS = path.join('supabase', 'migrations');
const AUTH_LINK = path.join(MIGRATIONS, '20261101000200_auth_link.sql');

function read(file = FILE) {
  if (!fs.existsSync(file)) throw new Error(`Missing ${file}`);
  return fs.readFileSync(file, 'utf8').replace(/--[^\n]*/g, '');
}
const policies = (sql) => [...sql.matchAll(/CREATE POLICY\s+(\w+)\s+ON storage\.objects([\s\S]*?);/gi)]
  .map(([, name, rest]) => ({ name, rest }));

describe('Migration 20261222000200_m10_reports_bucket.sql — private bucket vfda-reports (T114, static)', () => {
  test('FR-007, R11: the bucket vfda-reports is private and takes PDF only, made as in M4 and M5 (storage schema guard, ON CONFLICT keeps it private)', () => {
    const sql = read();
    assert.match(sql, /IF EXISTS \(SELECT 1 FROM pg_catalog\.pg_namespace WHERE nspname = 'storage'\)/, 'runs only where Supabase Storage exists');
    const bucket = sql.match(/INSERT INTO storage\.buckets[\s\S]*?;/)?.[0] || '';
    assert.match(bucket, /VALUES \('vfda-reports', 'vfda-reports', false,/, 'id, name, public = false');
    assert.match(bucket, /'\{application\/pdf\}'/, 'PDF only');
    assert.match(bucket, /ON CONFLICT \(id\) DO UPDATE SET public = false/, 'a second run keeps it private');
    assert.doesNotMatch(sql, /public\s*=\s*true/i);
  });

  test('Decision 22/12/2026: read and write policies on storage.objects for vfda-reports, to authenticated only, through app.has_role(\'vfda_staff\') (admin included)', () => {
    const sql = read();
    const list = policies(sql);
    const read_ = list.find(p => /FOR SELECT/i.test(p.rest));
    const write = list.find(p => /FOR INSERT/i.test(p.rest));
    assert.ok(read_, 'a SELECT policy');
    assert.ok(write, 'an INSERT policy');
    for (const p of [read_, write]) {
      assert.match(p.rest, /TO authenticated\b/, `${p.name}: authenticated only`);
      assert.match(p.rest, /bucket_id = 'vfda-reports'/, `${p.name}: this bucket only`);
      assert.match(p.rest, /app\.has_role\('vfda_staff'\)/, `${p.name}: vfda_staff, and admin through has_role`);
      assert.doesNotMatch(p.rest, /vfda_legal|'member'|'partner'/, `${p.name}: no other role`);
    }
    assert.match(read_.rest, /USING \(/);
    assert.match(write.rest, /WITH CHECK \(/);
    for (const p of list) assert.match(p.rest, /bucket_id = 'vfda-reports'/, `${p.name} concerns vfda-reports only`);
    // each policy is dropped first, so the file runs twice
    for (const p of list) assert.match(sql, new RegExp(`DROP POLICY IF EXISTS ${p.name} ON storage\\.objects`), `${p.name} is idempotent`);
  });

  test('R11: nothing for anon or PUBLIC, and no UPDATE or DELETE policy (each export is a new file)', () => {
    const sql = read();
    assert.doesNotMatch(sql, /TO\s+(anon|public)\b/i);
    for (const p of policies(sql)) assert.doesNotMatch(p.rest, /FOR (UPDATE|DELETE|ALL)/i, p.name);
    assert.doesNotMatch(sql, /GRANT[^;]*storage\.objects[^;]*\b(anon|PUBLIC)\b/i);
  });

  test('R11: the role check app.has_role is SECURITY DEFINER with an empty search_path', () => {
    const sql = read(AUTH_LINK);
    const header = sql.match(/CREATE OR REPLACE FUNCTION app\.has_role\([\s\S]*?AS \$\$/)?.[0] || '';
    assert.match(header, /SECURITY DEFINER/);
    assert.match(header, /SET search_path = ''/);
  });

  test('Only this migration makes the bucket: no older migration names vfda-reports', () => {
    const others = fs.readdirSync(MIGRATIONS).filter(f => f.endsWith('.sql') && f !== path.basename(FILE))
      .filter(f => fs.readFileSync(path.join(MIGRATIONS, f), 'utf8').includes('vfda-reports'));
    assert.deepEqual(others, []);
    assert.ok(fs.existsSync(FILE), `${FILE} exists`);
  });
});

describe('Migration — bucket vfda-reports on PGlite (T114)', () => {
  const PGLITE = process.env.M10_PGLITE;
  const skip = PGLITE ? false : 'M10_PGLITE is not set (PGlite is not a project dependency; run from the scratch install)';
  const USERS = {
    vfda_staff: '515529a9-46d9-559c-aab4-e5fb31eedeea',
    admin: 'dffdeb6f-0d86-5bd0-8d0e-85962427b1d2',
    vfda_legal: 'd8eb7d55-1c9f-59fe-8ebf-2c509ea2b49f',
    member: '118de3c8-88eb-5003-a2f9-26bbdd0186ae',
    partner: '1396ef42-92a1-55ca-bfd0-199050d5411b'
  };

  test('FR-007, decision 22/12/2026 on PGlite: the migrations run (this one twice); staff and admin write and read in vfda-reports; legal, member, partner and anon cannot', { skip }, async () => {
    const { PGlite } = await import(path.join(PGLITE, 'dist', 'index.js'));
    const { unaccent } = await import(path.join(PGLITE, 'dist', 'contrib', 'unaccent.js'));
    const db = new PGlite({ extensions: { unaccent } });
    // a minimal stand-in for Supabase auth and storage (the columns the migration and the checks use)
    await db.exec(`CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN;
      CREATE SCHEMA auth; CREATE SCHEMA IF NOT EXISTS extensions; CREATE SCHEMA storage;
      CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb, created_at timestamptz DEFAULT now());
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_setting('request.jwt.claim.role', true) $$;
      GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role; GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
      GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
      CREATE TABLE storage.buckets (id text PRIMARY KEY, name text NOT NULL, public boolean DEFAULT false, file_size_limit bigint, allowed_mime_types text[]);
      CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text REFERENCES storage.buckets(id), name text, owner uuid);
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
      GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
      GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO anon, authenticated;
      INSERT INTO storage.buckets (id, name) VALUES ('other', 'other');`);
    for (const f of fs.readdirSync(MIGRATIONS).filter(x => x.endsWith('.sql')).sort()) await db.exec(fs.readFileSync(path.join(MIGRATIONS, f), 'utf8'));
    await db.exec(fs.readFileSync(FILE, 'utf8'));   // the second run (idempotent)

    const bucket = (await db.query(`SELECT public, allowed_mime_types FROM storage.buckets WHERE id = 'vfda-reports'`)).rows;
    assert.equal(bucket.length, 1);
    assert.equal(bucket[0].public, false);
    assert.deepEqual(bucket[0].allowed_mime_types, ['application/pdf']);

    await db.exec('ALTER TABLE public.user_account DISABLE TRIGGER ALL;');
    for (const [role, id] of Object.entries(USERS)) {
      await db.query(`INSERT INTO public.user_account (user_id, email, role, account_status, created_at) VALUES ($1, $2, $3, 'active', now())
        ON CONFLICT (user_id) DO NOTHING`, [id, `${role}@example.test`, role]);
    }
    await db.exec('ALTER TABLE public.user_account ENABLE TRIGGER ALL;');
    const as = async (id) => db.exec(id
      ? `RESET ROLE; SELECT set_config('request.jwt.claim.sub', '${id}', false); SET ROLE authenticated;`
      : `RESET ROLE; SELECT set_config('request.jwt.claim.sub', '', false); SET ROLE anon;`);
    const put = (name) => db.query(`INSERT INTO storage.objects (bucket_id, name) VALUES ('vfda-reports', $1)`, [name]);
    const seen = async () => (await db.query(`SELECT name FROM storage.objects WHERE bucket_id = 'vfda-reports' ORDER BY name`)).rows.map(r => r.name);

    for (const role of ['vfda_staff', 'admin']) {
      await as(USERS[role]);
      await put(`r/${role}.pdf`);
      assert.ok((await seen()).includes(`r/${role}.pdf`), `${role} reads what it wrote`);
    }
    await as(USERS.vfda_staff);
    assert.deepEqual(await seen(), ['r/admin.pdf', 'r/vfda_staff.pdf'], 'staff reads every report file');

    for (const role of ['vfda_legal', 'member', 'partner']) {
      await as(USERS[role]);
      await assert.rejects(() => put(`r/${role}.pdf`), /row-level security/i, `${role} cannot write`);
      assert.deepEqual(await seen(), [], `${role} reads nothing`);
    }
    await as(null);
    await assert.rejects(() => put('r/anon.pdf'), /row-level security/i, 'anon cannot write');
    assert.deepEqual(await seen(), [], 'anon reads nothing');

    await as(USERS.vfda_staff);
    await assert.rejects(() => db.query(`INSERT INTO storage.objects (bucket_id, name) VALUES ('other', 'x.pdf')`), /row-level security/i,
      'the policy opens vfda-reports only');
    await db.exec('RESET ROLE;');
  });
});
