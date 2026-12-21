import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getDb, getOne, closeDatabase } from '../../lib/db/client.js';

// T041 (specs/010-m10-backoffice) [characterization]: US-4 Scenario 2 and BR-005 — no role, admin included, can edit or
// delete an audit record. The append-only triggers already exist (SQLite: lib/db/local-triggers.sql; PostgreSQL:
// trg_audit_log_append_only in supabase/migrations/20261101000400_rules.sql), so these tests may pass at once.
// tests/unit/audit-log.test.js is not changed.
// The PostgreSQL run needs PGlite, which is not a dependency of the project: it runs only when M10_PGLITE points to an
// installed @electric-sql/pglite folder (scratch install, as for the M2/M4/M5 migrations) and is skipped otherwise.
// Online, tests/rls/m10-rls.test.js checks the same on cinematch-dev.
const ADMIN = 'dffdeb6f-0d86-5bd0-8d0e-85962427b1d2';   // seed admin Vũ Đức Anh
const STAFF = '515529a9-46d9-559c-aab4-e5fb31eedeea';   // seed vfda_staff Nguyễn Thị Thu Hà
const SEED_ROW = 'a17dcb42-e782-5007-8a6b-5a0e16a1ccaa';  // content.approve of a79d7371 (49_audit_log.csv)
const APPEND_ONLY = /append-only/i;
const MIGRATIONS = path.join('supabase', 'migrations');

const rowOf = (id) => getOne('SELECT * FROM audit_log WHERE audit_log_id = ?', [id]);
const total = () => Number(getOne('SELECT COUNT(*) AS n FROM audit_log').n);

describe('US-4 Sc2, BR-005: audit records are append-only on SQLite (T041)', () => {
  beforeEach(() => closeDatabase());

  test('BR-005: UPDATE of an audit record is refused with "Audit records are append-only"; the row is unchanged', () => {
    const before = rowOf(SEED_ROW);
    assert.ok(before, 'the seed audit row exists');
    assert.throws(() => getDb().prepare("UPDATE audit_log SET action = 'content.hide', admin_id = ? WHERE audit_log_id = ?").run(ADMIN, SEED_ROW), APPEND_ONLY);
    assert.deepEqual(rowOf(SEED_ROW), before);
  });

  test('BR-005: DELETE of an audit record is refused; the log keeps every row', () => {
    const count = total();
    assert.throws(() => getDb().prepare('DELETE FROM audit_log WHERE audit_log_id = ?').run(SEED_ROW), APPEND_ONLY);
    assert.throws(() => getDb().prepare('DELETE FROM audit_log').run(), APPEND_ONLY);
    assert.equal(total(), count);
  });

  test('BR-005: the refusal holds inside a transaction (the path every admin action uses)', async () => {
    const { withTransaction } = await import('../../lib/db/client.js');
    assert.throws(() => withTransaction(db => db.prepare("UPDATE audit_log SET logged_at = '2020-01-01T00:00:00+07:00' WHERE admin_id = ?").run(STAFF)), APPEND_ONLY);
    assert.equal(rowOf(SEED_ROW).logged_at, '2026-09-12T09:30:00+07:00');
  });
});

describe('US-4 Sc2, BR-005: audit records are append-only on PostgreSQL (T041)', () => {
  const sql = () => fs.readdirSync(MIGRATIONS).filter(f => f.endsWith('.sql')).sort()
    .map(f => fs.readFileSync(path.join(MIGRATIONS, f), 'utf8')).join('\n').replace(/--[^\n]*/g, '');

  test('BR-005: trg_audit_log_append_only fires BEFORE UPDATE OR DELETE on public.audit_log, for every row', () => {
    assert.match(sql(), /CREATE TRIGGER trg_audit_log_append_only\s+BEFORE UPDATE OR DELETE ON public\.audit_log\s+FOR EACH ROW EXECUTE FUNCTION app\.audit_log_append_only\(\)/);
  });

  test('BR-005: app.audit_log_append_only() raises for everyone — no role, owner or admin exception in its body', () => {
    const all = sql();
    const bodies = [...all.matchAll(/CREATE OR REPLACE FUNCTION app\.audit_log_append_only\(\)[\s\S]*?AS (\$\w*\$)([\s\S]*?)\1/g)].map(m => m[2]);
    assert.ok(bodies.length >= 1, 'function found');
    const last = bodies.at(-1);
    assert.match(last, /RAISE EXCEPTION 'Audit records are append-only/);
    assert.doesNotMatch(last, /\bIF\b|has_role|current_user|session_user|auth\.(uid|role)|RETURN (NEW|OLD)/i, 'no path lets a row through');
  });

  test('BR-005: no later migration drops or disables the append-only trigger', () => {
    assert.doesNotMatch(sql(), /DISABLE TRIGGER (trg_audit_log_append_only|ALL)\b[^;]*audit_log|ALTER TABLE public\.audit_log DISABLE/i);
    const drops = (sql().match(/DROP TRIGGER IF EXISTS trg_audit_log_append_only/g) || []).length;
    const creates = (sql().match(/CREATE TRIGGER trg_audit_log_append_only/g) || []).length;
    assert.equal(drops, creates, 'every drop is followed by its create');
  });

  const PGLITE = process.env.M10_PGLITE;
  const skip = PGLITE ? false : 'M10_PGLITE is not set (PGlite is not a project dependency; run from the scratch install)';

  test('BR-005 on PGlite: UPDATE and DELETE refused as the table owner and as an authenticated admin', { skip }, async () => {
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
    await db.exec('ALTER TABLE public.user_account DISABLE TRIGGER ALL;');
    await db.query(`INSERT INTO public.user_account (user_id, email, role, account_status, created_at) VALUES ($1, 'admin@example.test', 'admin', 'active', now())`, [ADMIN]);
    await db.exec('ALTER TABLE public.user_account ENABLE TRIGGER ALL;');
    await db.query(`INSERT INTO public.audit_log (audit_log_id, action, admin_id, target_id, logged_at) VALUES ($1, 'content.approve', $2, $1, now())`, [SEED_ROW, ADMIN]);
    const refusedSql = async (statement) => { await assert.rejects(() => db.query(statement, [SEED_ROW]), APPEND_ONLY, statement); };

    // the table owner (the migration's role), which bypasses Row Level Security
    await refusedSql(`UPDATE public.audit_log SET action = 'content.hide' WHERE audit_log_id = $1`);
    await refusedSql(`DELETE FROM public.audit_log WHERE audit_log_id = $1`);

    // an authenticated admin (has_role('admin') is true), with an UPDATE/DELETE grant added for the test only
    await db.exec('GRANT UPDATE, DELETE ON public.audit_log TO authenticated;');
    await db.exec(`CREATE POLICY m10_test_admin_all ON public.audit_log FOR ALL TO authenticated USING (true) WITH CHECK (true);`);
    await db.exec(`SELECT set_config('request.jwt.claim.sub', '${ADMIN}', false); SET ROLE authenticated;`);
    await refusedSql(`UPDATE public.audit_log SET action = 'content.hide' WHERE audit_log_id = $1`);
    await refusedSql(`DELETE FROM public.audit_log WHERE audit_log_id = $1`);
    await db.exec('RESET ROLE;');
    const left = (await db.query('SELECT action FROM public.audit_log WHERE audit_log_id = $1', [SEED_ROW])).rows;
    assert.deepEqual(left.map(r => r.action), ['content.approve']);
    await db.close();
  });
});
