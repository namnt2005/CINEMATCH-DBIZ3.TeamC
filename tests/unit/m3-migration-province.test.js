import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { seedData, expectedRows, normalise } from './province-oracle.js';

// T048 (specs/011-m3-compare; FR-019, R8, R9, decision 3): v_province_readiness in
// supabase/migrations/20261223000100_m3_compare_province.sql. Static checks always run. The PostgreSQL run needs PGlite,
// not a project dependency: it runs only when M3_PGLITE (or M10_PGLITE) points to an installed @electric-sql/pglite
// folder. On PGlite the view gives the rows of the formula (tests/unit/province-oracle.js, which the node:sqlite view
// also matches in T046) on the seed and on the T047 fixture; computed_at is not compared.
const FILE = path.join('supabase', 'migrations', '20261223000100_m3_compare_province.sql');
const MIGRATIONS = path.join('supabase', 'migrations');
const PGLITE = process.env.M3_PGLITE || process.env.M10_PGLITE || '';
const skip = PGLITE ? false : 'set M3_PGLITE to an installed @electric-sql/pglite folder to run the PostgreSQL case';
const statements = () => fs.readFileSync(FILE, 'utf8').replace(/--[^\n]*/g, '');

describe('Migration — v_province_readiness (T048, static)', () => {
  test('R8: the view is the postgres rendering of lib/db/province-readiness-view.sql, in public', async () => {
    const { renderProvinceView } = await import('../../lib/provinces/render-view.js');
    const sql = fs.readFileSync(FILE, 'utf8');
    assert.match(sql, /CREATE OR REPLACE VIEW public\.v_province_readiness AS/);
    assert.ok(sql.includes(renderProvinceView('postgres').trim()), 'the migration embeds the current rendering');
    assert.doesNotMatch(renderProvinceView('postgres'), /\{\{/, 'no placeholder left');
    assert.doesNotMatch(renderProvinceView('sqlite'), /\{\{/, 'no placeholder left');
  });

  test('R9 / decision 3: SELECT for authenticated only, nothing for anon', () => {
    const sql = statements();
    assert.match(sql, /REVOKE ALL ON public\.v_province_readiness FROM PUBLIC, anon/);
    assert.match(sql, /GRANT SELECT ON public\.v_province_readiness TO authenticated;/);
    assert.doesNotMatch(sql, /GRANT[^;]*v_province_readiness[^;]*anon/);
  });

  test('the file still only adds', () => {
    const sql = statements();
    assert.doesNotMatch(sql, /\bALTER TABLE\b/i);
    assert.doesNotMatch(sql, /\bDROP\b/i);
  });
});

describe('Migration — v_province_readiness on PGlite (T048)', () => {
  test('same rows as the formula on the seed and with the Ninh Bình fixture; anon refused', { skip }, async () => {
    const { PGlite } = await import(path.join(PGLITE, 'dist', 'index.js'));
    const { unaccent } = await import(path.join(PGLITE, 'dist', 'contrib', 'unaccent.js'));
    const db = new PGlite({ extensions: { unaccent } });
    await db.exec(`CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN;
      CREATE SCHEMA auth; CREATE SCHEMA IF NOT EXISTS extensions;
      CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb, created_at timestamptz DEFAULT now());
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_setting('request.jwt.claim.role', true) $$;
      GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role; GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
      GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;`);
    for (const f of fs.readdirSync(MIGRATIONS).filter((x) => x.endsWith('.sql')).sort()) await db.exec(fs.readFileSync(path.join(MIGRATIONS, f), 'utf8'));
    await db.exec(fs.readFileSync(FILE, 'utf8'));   // the second run (idempotent)
    const { loadSeed } = await import('./m3-pglite-seed.js');
    await loadSeed(db, ['user_account', 'province', 'location', 'authority_contact', 'organisation', 'project', 'location_interest', 'province_notice']);
    const read = async () => {
      await db.exec('RESET ROLE; SET ROLE authenticated;');
      const rows = (await db.query('SELECT * FROM public.v_province_readiness ORDER BY province_id')).rows.map(normalise);
      await db.exec('RESET ROLE;');
      return rows;
    };

    const seed = seedData();
    assert.deepEqual(await read(), expectedRows(seed), 'the seed');

    // the T047 fixture: 3 more published Ninh Bình locations with fresh contacts
    const template = seed.location.find((l) => l.slug === 'tam-coc');
    const contactTemplate = seed.authority_contact.find((c) => c.location_id === template.location_id);
    const added = { location: [], authority_contact: [] };
    for (let i = 0; i < 3; i++) {
      const id = randomUUID();
      const loc = { ...template, location_id: id, slug: `fixture-nb-${i}`, intake_status: 'awaiting_contact', published: 'false' };
      const cols = Object.keys(loc);
      await db.query(`INSERT INTO public.location (${cols.join(', ')}) VALUES (${cols.map((_, k) => `$${k + 1}`).join(', ')})`, cols.map((c) => loc[c]));
      const contact = { ...contactTemplate, location_id: id, verified_at: new Date().toISOString(), contact_verified: 'true' };
      const ccols = Object.keys(contact);
      await db.query(`INSERT INTO public.authority_contact (${ccols.join(', ')}) VALUES (${ccols.map((_, k) => `$${k + 1}`).join(', ')})`, ccols.map((c) => contact[c]));
      await db.query("UPDATE public.location SET intake_status = 'published', published = true WHERE location_id = $1", [id]);
      added.location.push({ ...loc, intake_status: 'published', published: 'true' });
      added.authority_contact.push(contact);
    }
    const withFixture = { ...seed, location: [...seed.location, ...added.location], authority_contact: [...seed.authority_contact, ...added.authority_contact] };
    const rows = await read();
    assert.deepEqual(rows, expectedRows(withFixture), 'with the fixture');
    assert.equal(rows.find((r) => r.slug === 'ninh-binh').enough_data, true);

    await db.exec('SET ROLE anon;');
    await assert.rejects(() => db.query('SELECT * FROM public.v_province_readiness'), /permission denied/, 'anon is refused');
    await db.exec('RESET ROLE;');
    await db.close();
  });
});
