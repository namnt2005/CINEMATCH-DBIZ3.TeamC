import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

// T078 (specs/010-m10-backoffice): the report part of supabase/migrations/20261222000100_m10_reports.sql and its SQLite twin
// (data-model §6, research R6, R11). FR-007, BR-004, BR-005, D2.
// Static checks always run. The PostgreSQL run needs PGlite, which is not a project dependency: it runs only when
// M10_PGLITE points to an installed @electric-sql/pglite folder (as in tests/unit/m10-audit-append-only.test.js).
const FILE = path.join('supabase', 'migrations', '20261222000100_m10_reports.sql');
const LOCAL = path.join('lib', 'db', 'local-triggers.sql');
const MIGRATIONS = path.join('supabase', 'migrations');
const FUNCTIONS = ['app_save_quarterly_report', 'app_mark_report_reread', 'app_export_report'];

function read(file = FILE) {
  if (!fs.existsSync(file)) throw new Error(`Missing ${file}`);
  return fs.readFileSync(file, 'utf8').replace(/--[^\n]*/g, '');
}
function fn(sql, schema, name) {
  const m = sql.match(new RegExp(`CREATE OR REPLACE FUNCTION ${schema}\\.${name}\\(([\\s\\S]*?)AS (\\$\\w*\\$)([\\s\\S]*?)\\2`));
  assert.ok(m, `function ${schema}.${name} not found`);
  return { header: m[1], body: m[3] };
}

describe('Migration 20261222000100_m10_reports.sql — quarterly report (T078, static)', () => {
  for (const name of FUNCTIONS) {
    test(`BR-004, R11: public.${name} is SECURITY DEFINER, search_path '', executable by authenticated only`, () => {
      const sql = read();
      const { header, body } = fn(sql, 'public', name);
      assert.match(header, /SECURITY DEFINER/);
      assert.match(header, /SET search_path = ''/);
      assert.match(sql, new RegExp(`REVOKE (ALL|EXECUTE) ON FUNCTION public\\.${name}\\([^)]*\\) FROM PUBLIC, anon`));
      assert.match(sql, new RegExp(`GRANT EXECUTE ON FUNCTION public\\.${name}\\([^)]*\\) TO authenticated`));
      assert.match(body, /has_role\('vfda_staff'\)/, 'vfda_staff (admin through has_role)');
      assert.doesNotMatch(body, /has_role\('vfda_legal'\)/, 'not vfda_legal');
    });
  }

  test('OQ 6: app_save_quarterly_report clears reread_by when a narrative changes', () => {
    const { body } = fn(read(), 'public', 'app_save_quarterly_report');
    assert.match(body, /reread_by\s*=\s*NULL/i);
  });

  test('BR-004: app_mark_report_reread sets reread_by = auth.uid()', () => {
    const { body } = fn(read(), 'public', 'app_mark_report_reread');
    assert.match(body, /reread_by\s*=\s*auth\.uid\(\)/i);
  });

  test('BR-004, OQ 14: app_export_report requires reread_by and both narratives, then sets report_pdf_url and exported_at', () => {
    const { body } = fn(read(), 'public', 'app_export_report');
    assert.match(body, /REREAD_REQUIRED/);
    assert.match(body, /narrative_vi/);
    assert.match(body, /narrative_en/);
    assert.match(body, /report_pdf_url\s*=/);
    assert.match(body, /exported_at\s*=/);
  });

  test('D2: trg_quarterly_report_audit (AFTER UPDATE) writes report.reread on reread_by NULL → set and report.export on exported_at NULL → set, target report_id', () => {
    const sql = read();
    const { body } = fn(sql, 'app', 'audit_quarterly_report');
    assert.match(body, /OLD\.reread_by IS NULL AND NEW\.reread_by IS NOT NULL/i);
    assert.match(body, /OLD\.exported_at IS NULL AND NEW\.exported_at IS NOT NULL/i);
    assert.match(body, /'report\.reread'/);
    assert.match(body, /'report\.export'/);
    assert.match(body, /NEW\.report_id/);
    assert.match(sql, /DROP TRIGGER IF EXISTS trg_quarterly_report_audit ON public\.quarterly_report/);
    assert.match(sql, /CREATE TRIGGER trg_quarterly_report_audit\s+AFTER UPDATE ON public\.quarterly_report\s+FOR EACH ROW\s+EXECUTE FUNCTION app\.audit_quarterly_report\(\)/);
  });

  test('R11: direct INSERT, UPDATE and DELETE on quarterly_report are revoked from authenticated (writes go through the functions)', () => {
    assert.match(read(), /REVOKE (INSERT, UPDATE, DELETE|ALL) ON (TABLE )?public\.quarterly_report FROM (anon, )?authenticated/i);
  });

  test('BR-004: the CHECK ck_quarterly_report_reread_before_export is kept (not dropped by M10)', () => {
    assert.doesNotMatch(read(), /DROP CONSTRAINT (IF EXISTS )?ck_quarterly_report_reread_before_export/i);
  });

  test('D2 (SQLite twin): lib/db/local-triggers.sql writes report.reread from reread_by on quarterly_report', () => {
    const local = read(LOCAL);
    const m = local.match(/CREATE TRIGGER IF NOT EXISTS (\w+)\s+AFTER UPDATE OF reread_by ON quarterly_report[\s\S]*?END;/i);
    assert.ok(m, 'an AFTER UPDATE OF reread_by trigger on quarterly_report');
    assert.match(m[0], /'report\.reread'/);
    assert.match(m[0], /NEW\.reread_by/);
    assert.match(m[0], /NEW\.report_id/);
    assert.doesNotMatch(local, /'report\.export'/, 'the export is recorded by writeAudit in the same transaction (Known limitation 4)');
  });
});

describe('Migration — quarterly report on PGlite (T078)', () => {
  const PGLITE = process.env.M10_PGLITE;
  const skip = PGLITE ? false : 'M10_PGLITE is not set (PGlite is not a project dependency; run from the scratch install)';
  const STAFF = '515529a9-46d9-559c-aab4-e5fb31eedeea';
  const MEMBER = '118de3c8-88eb-5003-a2f9-26bbdd0186ae';

  test('BR-004, BR-005, D2 on PGlite: the migration runs twice; reread and export write one record each; the CHECK holds; a failing audit rolls back', { skip }, async () => {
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
    for (const f of fs.readdirSync(MIGRATIONS).filter(x => x.endsWith('.sql')).sort()) await db.exec(fs.readFileSync(path.join(MIGRATIONS, f), 'utf8'));
    await db.exec(fs.readFileSync(FILE, 'utf8'));   // the second run (idempotent)
    await db.exec('ALTER TABLE public.user_account DISABLE TRIGGER ALL;');
    for (const [id, role] of [[STAFF, 'vfda_staff'], [MEMBER, 'member']]) {
      await db.query(`INSERT INTO public.user_account (user_id, email, role, account_status, created_at) VALUES ($1, $2, $3, 'active', now())`, [id, `${role}@example.test`, role]);
    }
    await db.exec('ALTER TABLE public.user_account ENABLE TRIGGER ALL;');
    const report = randomUUID();
    await db.query(`INSERT INTO public.quarterly_report (report_id, period_start, period_end, demand_index, narrative_vi, narrative_en)
      VALUES ($1, '2026-04-01', '2026-06-30', '[]'::jsonb, 'Có 6 dự án [I1].', '6 projects [I1].')`, [report]);
    // audit_log is readable by admin only (rls_audit_log_select_admin), so the rows are read as the owner; the role
    // the test was acting as is then taken again
    const audits = async (action) => {
      const acting = (await db.query('SELECT current_user AS u')).rows[0].u === 'authenticated';
      await db.exec('RESET ROLE;');
      const { rows } = await db.query('SELECT admin_id FROM public.audit_log WHERE target_id = $1 AND action = $2', [report, action]);
      if (acting) await db.exec('SET ROLE authenticated;');
      return rows;
    };
    const as = async (user) => db.exec(`RESET ROLE; SELECT set_config('request.jwt.claim.sub', '${user}', false); SET ROLE authenticated;`);

    // the CHECK, as the owner
    await assert.rejects(() => db.query(`UPDATE public.quarterly_report SET exported_at = now() WHERE report_id = $1`, [report]), /ck_quarterly_report_reread_before_export/);

    await as(MEMBER);
    await assert.rejects(() => db.query('SELECT public.app_mark_report_reread($1)', [report]), /FORBIDDEN|permission denied/i, 'a member is refused');

    await as(STAFF);
    await assert.rejects(() => db.query('SELECT public.app_export_report($1, $2)', [report, `${report}/a.pdf`]), /REREAD_REQUIRED/);
    assert.equal((await audits('report.export')).length, 0);
    await db.query('SELECT public.app_mark_report_reread($1)', [report]);
    assert.deepEqual((await audits('report.reread')).map(r => r.admin_id), [STAFF]);

    // a failing audit insert rolls the export back
    await db.exec('RESET ROLE;');
    await db.exec(`CREATE FUNCTION public.t078_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
      IF NEW.action = 'report.export' THEN RAISE EXCEPTION 'audit down'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER t078_fail BEFORE INSERT ON public.audit_log FOR EACH ROW EXECUTE FUNCTION public.t078_fail();`);
    await as(STAFF);
    await assert.rejects(() => db.query('SELECT public.app_export_report($1, $2)', [report, `${report}/a.pdf`]), /audit down/);
    await db.exec('RESET ROLE; DROP TRIGGER t078_fail ON public.audit_log;');
    assert.equal((await db.query('SELECT exported_at FROM public.quarterly_report WHERE report_id = $1', [report])).rows[0].exported_at, null);

    await as(STAFF);
    await db.query('SELECT public.app_export_report($1, $2)', [report, `${report}/b.pdf`]);
    assert.deepEqual((await audits('report.export')).map(r => r.admin_id), [STAFF]);
    await db.exec('RESET ROLE;');
    await db.close();
  });
});
