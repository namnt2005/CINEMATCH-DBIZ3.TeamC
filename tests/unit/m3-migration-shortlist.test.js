import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

// T032 (specs/011-m3-compare): app_set_shortlist in supabase/migrations/20261223000100_m3_compare_province.sql
// (data-model §4, research R6; FR-018, decisions 8, 9, 10). Static checks always run. The PostgreSQL run needs PGlite,
// which is not a project dependency: it runs only when M3_PGLITE (or M10_PGLITE) points to an installed
// @electric-sql/pglite folder (as tests/unit/m10-migration-reports.test.js).
const NAME = '20261223000100_m3_compare_province.sql';
const FILE = path.join('supabase', 'migrations', NAME);
const MIGRATIONS = path.join('supabase', 'migrations');

function read() {
  if (!fs.existsSync(FILE)) throw new Error(`Missing ${FILE}`);
  return fs.readFileSync(FILE, 'utf8').replace(/--[^\n]*/g, '');
}
function fn(sql, name) {
  const m = sql.match(new RegExp(`CREATE OR REPLACE FUNCTION public\\.${name}\\(([\\s\\S]*?)AS (\\$\\w*\\$)([\\s\\S]*?)\\2`));
  assert.ok(m, `function public.${name} not found`);
  return { header: m[1], body: m[3] };
}

describe(`Migration ${NAME} — shortlist (T032, static)`, () => {
  test('the migration is new: not in git HEAD, and the latest file of supabase/migrations', () => {
    assert.ok(fs.existsSync(FILE), `${FILE} exists`);
    const files = fs.readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort();
    assert.equal(files.at(-1), NAME);
    let tracked = '';
    try { tracked = execFileSync('git', ['ls-tree', '--name-only', 'main', `${MIGRATIONS}/`], { encoding: 'utf8' }); } catch { tracked = ''; }
    assert.ok(!tracked.includes(NAME), 'not on main yet (a pushed migration is never edited)');
  });

  test('it only adds: no ALTER TABLE, DROP TABLE or DROP FUNCTION of an existing object', () => {
    const sql = read();
    assert.doesNotMatch(sql, /\bALTER\s+TABLE\b/i);
    assert.doesNotMatch(sql, /\bDROP\s+(TABLE|FUNCTION|POLICY)\b/i);
  });

  test('R6: public.app_set_shortlist(uuid, uuid, text) is SECURITY DEFINER with search_path \'\'', () => {
    const { header, body } = fn(read(), 'app_set_shortlist');
    assert.match(header, /p_project uuid,\s*p_location uuid,\s*p_role text/);
    assert.match(header, /SECURITY DEFINER/);
    assert.match(header, /SET search_path = ''/);
    for (const code of ['UNAUTHENTICATED', 'PROJECT_NOT_FOUND', 'FORBIDDEN', 'INVALID_ROLE', 'LOCATION_NOT_FOUND', 'NOT_PUBLISHED']) {
      assert.match(body, new RegExp(`'${code}'`), code);
    }
    assert.match(body, /app\.project_readiness/, 'the score is read from the readiness view');
  });

  test('decision 9 / grants: EXECUTE revoked from PUBLIC, anon and granted to authenticated', () => {
    const sql = read();
    assert.match(sql, /REVOKE ALL ON FUNCTION public\.app_set_shortlist\(uuid, uuid, text\) FROM PUBLIC, anon;/);
    assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.app_set_shortlist\(uuid, uuid, text\) TO authenticated;/);
  });

  test('decision 10: no UPDATE or DELETE policy is added to project_shortlist (RLS unchanged)', () => {
    assert.doesNotMatch(read(), /CREATE POLICY[^;]*project_shortlist/i);
  });
});

describe('Migration — shortlist on PGlite (T032)', () => {
  const PGLITE = process.env.M3_PGLITE || process.env.M10_PGLITE;
  const skip = PGLITE ? false : 'M3_PGLITE is not set (PGlite is not a project dependency; run from the scratch install)';
  const LENA = '4ef79de6-8efb-58f7-8514-9c0532345ac4';
  const DANIEL = '2985398f-7372-5d92-a85d-117c3a4b91e4';
  const LAST_FERRY = 'd74c8638-b266-5ed1-bc2c-ca130a0463da';
  const MONSOON = 'f1419149-4224-59e3-84d5-0697a882957c';
  const RICE = 'acbcadc9-e8ae-5507-b207-6322f59faf0e';
  const TRANG_AN = '607132bd-b05b-52c6-900f-5f2928c17a9e';
  const TAM_COC = '29b80495-6dbd-5d4f-b320-96ae8ccf0729';
  const CUA_VAN = 'ae2760b4-7a9b-5528-a202-39e5a1d456f0';

  test('data-model §4 rules 1–7 on PGlite with the schema and the seed', { skip }, async () => {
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
    // the seed rows the rules need, loaded as the owner with triggers off
    const { loadSeed } = await import('./m3-pglite-seed.js');
    await loadSeed(db, ['user_account', 'producer_organisation', 'project', 'project_member', 'province', 'location', 'project_shortlist', 'project_province']);
    const as = async (user) => db.exec(`RESET ROLE; SELECT set_config('request.jwt.claim.sub', '${user ?? ''}', false); SET ROLE authenticated;`);
    const set = (p, l, r) => db.query('SELECT public.app_set_shortlist($1, $2, $3) AS r', [p, l, r]).then((x) => x.rows[0].r);
    const count = async (p, l) => { await db.exec('RESET ROLE;'); return Number((await db.query('SELECT count(*) AS n FROM public.project_shortlist WHERE project_id = $1 AND location_id = $2', [p, l])).rows[0].n); };

    await as(null);
    await assert.rejects(() => set(MONSOON, TRANG_AN, 'primary'), /UNAUTHENTICATED/, 'rule 1');
    await as(DANIEL);
    await assert.rejects(() => set(MONSOON, TRANG_AN, 'primary'), /PROJECT_NOT_FOUND/, 'not a member');
    await assert.rejects(() => set(RICE, TRANG_AN, 'primary'), /FORBIDDEN/, 'rule 2: a view member');
    await as(LENA);
    await assert.rejects(() => set(MONSOON, TRANG_AN, 'favourite'), /INVALID_ROLE/, 'rule 3');
    await assert.rejects(() => set(MONSOON, '00000000-0000-4000-8000-000000000000', 'primary'), /LOCATION_NOT_FOUND/, 'rule 4');
    await assert.rejects(() => set(MONSOON, CUA_VAN, 'primary'), /NOT_PUBLISHED/, 'rule 4');
    const first = await set(MONSOON, TRANG_AN, 'primary');
    assert.equal(first.role, 'primary');
    assert.equal(Number(first.locations_score), 75, 'rule 7: 50 + 25 primary');
    await as(LENA);
    await set(MONSOON, TRANG_AN, 'backup');
    assert.equal(await count(MONSOON, TRANG_AN), 1, 'rule 5: updated, not duplicated');
    await as(LENA);
    const demote = await set(LAST_FERRY, TAM_COC, 'primary');
    assert.equal(demote.demoted_location_id, TRANG_AN, 'rule 6: the old primary becomes backup');
    await db.exec('RESET ROLE;');
    assert.equal((await db.query("SELECT count(*) AS n FROM public.project_shortlist WHERE project_id = $1 AND role = 'primary'", [LAST_FERRY])).rows[0].n, 1);
    await db.close();
  });
});
