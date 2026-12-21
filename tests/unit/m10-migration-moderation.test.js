import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// T021 (specs/010-m10-backoffice): static checks of the moderation part of supabase/migrations/20261112000100_m10_backoffice.sql
// and of its SQLite twin lib/db/local-triggers.sql. FR-002, FR-008, BR-001, BR-002, BR-005, D1, D2, D4.
// As for M2 and M4, the migration is also run on PGlite in a scratch folder by the code task (T027), not in npm test.
const FILE = path.join('supabase', 'migrations', '20261112000100_m10_backoffice.sql');
const LOCAL = path.join('lib', 'db', 'local-triggers.sql');
const SQLITE_SOURCE = path.join('lib', 'db', 'sqlite', 'moderation.js');

function read(file = FILE) {
  if (!fs.existsSync(file)) throw new Error(`Missing ${file}`);
  return fs.readFileSync(file, 'utf8').replace(/--[^\n]*/g, '');
}
function fn(sql, schema, name) {
  const m = sql.match(new RegExp(`CREATE OR REPLACE FUNCTION ${schema}\\.${name}\\(([\\s\\S]*?)AS (\\$\\w*\\$)([\\s\\S]*?)\\2`));
  assert.ok(m, `function ${schema}.${name} not found`);
  return { header: m[1], body: m[3] };
}

describe('Migration 20261112000100_m10_backoffice.sql — moderation (T021)', () => {
  for (const name of ['app_save_org_profile', 'app_decide_moderation']) {
    test(`FR-002, R4: public.${name} is SECURITY DEFINER with an empty search_path`, () => {
      const { header } = fn(read(), 'public', name);
      assert.match(header, /SECURITY DEFINER/);
      assert.match(header, /SET search_path = ''/);
    });

    test(`FR-002: public.${name} is executable by authenticated only, never by anon or PUBLIC`, () => {
      const sql = read();
      assert.match(sql, new RegExp(`REVOKE (ALL|EXECUTE) ON FUNCTION public\\.${name}\\([^)]*\\) FROM PUBLIC, anon`));
      assert.match(sql, new RegExp(`GRANT EXECUTE ON FUNCTION public\\.${name}\\([^)]*\\) TO authenticated`));
    });
  }

  test('BR-001 (D1): app_save_org_profile writes the public and member-layer fields into one pending moderation_item, never into the live tables', () => {
    const { body } = fn(read(), 'public', 'app_save_org_profile');
    assert.match(body, /public\.moderation_item/);
    assert.match(body, /submitted_content/);
    assert.match(body, /'pending'/);
    assert.match(body, /resubmissions/);
    assert.match(body, /public\.organisation_private_layer/, 'the private layer is still saved at once');
    assert.doesNotMatch(body, /UPDATE public\.organisation\s+SET/, 'organisation is not written by a partner save');
    assert.doesNotMatch(body, /UPDATE public\.organisation_member_layer\s+SET/, 'the member layer is not written by a partner save');
  });

  test('FR-002: app_decide_moderation is for vfda_staff (admin through has_role) and only on a pending item', () => {
    const { body } = fn(read(), 'public', 'app_decide_moderation');
    assert.match(body, /app\.has_role\('vfda_staff'\)/);
    assert.match(body, /NOT_PENDING/);
  });

  test('BR-002: app_decide_moderation refuses hidden without a trimmed reason of 10–1000 characters', () => {
    const { body } = fn(read(), 'public', 'app_decide_moderation');
    assert.match(body, /char_length\(\s*btrim\(\s*p_reason\s*\)\s*\)/);
    assert.match(body, /\b10\b/);
    assert.match(body, /\b1000\b/);
  });

  test('BR-001 (D1, D4): Approve copies the snapshot into organisation and the member layer; a photo decision sets location_image.status', () => {
    const { body } = fn(read(), 'public', 'app_decide_moderation');
    assert.match(body, /UPDATE public\.organisation\s+SET/);
    assert.match(body, /public\.organisation_member_layer/);
    assert.match(body, /submitted_content/);
    assert.match(body, /UPDATE public\.location_image\s+SET status/);
  });

  test('BR-005 (D2): the decision function does not write the audit record itself — the trigger does', () => {
    const { body } = fn(read(), 'public', 'app_decide_moderation');
    assert.doesNotMatch(body, /INSERT INTO public\.audit_log/);
  });

  test('BR-005, FR-008 (D2): trg_moderation_item_audit writes content.approve / content.hide after the status changes', () => {
    const sql = read();
    const { header, body } = fn(sql, 'app', 'audit_moderation_item');
    assert.match(header, /RETURNS trigger/i);
    assert.match(body, /INSERT INTO public\.audit_log/);
    assert.match(body, /'content\.approve'/);
    assert.match(body, /'content\.hide'/);
    assert.match(body, /COALESCE\(\s*auth\.uid\(\)\s*,\s*NEW\.decided_by\s*\)/);
    assert.match(body, /NEW\.content_id/);
    assert.match(sql, /CREATE TRIGGER trg_moderation_item_audit\s+AFTER UPDATE OF content_status ON public\.moderation_item/);
  });

  test('BR-005 (D2): the SQLite twin has the same trigger, and the sqlite source does not call writeAudit for decisions', () => {
    const local = read(LOCAL);
    assert.match(local, /CREATE TRIGGER trg_moderation_item_audit\s+AFTER UPDATE OF content_status ON moderation_item/);
    assert.match(local, /'content\.approve'/);
    assert.match(local, /'content\.hide'/);
    assert.doesNotMatch(read(SQLITE_SOURCE), /writeAudit\(/);
  });
});
