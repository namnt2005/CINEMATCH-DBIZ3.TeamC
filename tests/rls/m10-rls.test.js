// Online checks of M10 moderation on cinematch-dev (specs/010-m10-backoffice, T046 started with slice 1).
// NOT part of `npm test`. Run: npm run test:rls (= node --env-file=.env --test tests/rls/*.test.js), by Nam Tran,
// after the M10 migration is pushed and the seed is loaded. Keys only in .env; nothing is printed.
// Member fixtures only (plan.md Testing): an account is created with the admin API (no email sent) and removed afterwards.
// FR-001, FR-002, BR-001, BR-002, BR-005, D4.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUBLISHABLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY;
const options = { auth: { persistSession: false, autoRefreshToken: false } };

const PHOTO_ITEM = 'e3f7e9d8-70ea-5759-90fa-483610f325b9';   // seed: pending location_image item
const PHOTO_URL = 'https://storage.cinematch.example/locations/cai-rang/02.jpg';
const MEKONG = '35683fa1-af07-55a0-8bdd-276a37becc29';
const REASON = 'The usage right of this photo is not shown; please upload the licence.';

let anon;
let admin;
let member;
let memberClient;

const refused = (error) => Boolean(error) && (error.code === '42501' || /permission denied|FORBIDDEN/i.test(error.message || ''));
async function readsNothing(client, table, filter = (q) => q) {
  const { data, error } = await filter(client.from(table).select('*')).limit(5);
  if (error) assert.ok(refused(error), `${table}: unexpected ${error.code} ${error.message}`);
  else assert.equal(data.length, 0, `${table}: ${data.length} rows readable`);
}
const seedItem = async () => (await admin.from('moderation_item').select('content_status, decided_by').eq('content_id', PHOTO_ITEM).single()).data;
const contentAudit = async () => (await admin.from('audit_log').select('audit_log_id').eq('target_id', PHOTO_ITEM).in('action', ['content.approve', 'content.hide'])).data || [];

describe('M10 moderation on cinematch-dev (npm run test:rls)', () => {
  before(async () => {
    const missing = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY'].filter(n => !process.env[n]);
    assert.deepEqual(missing, [], `Set ${missing.join(', ')} in .env (see .env.example)`);
    anon = createClient(URL, PUBLISHABLE, options);
    admin = createClient(URL, SECRET, options);
    const email = `rls-m10-${randomUUID()}@example.test`;
    const password = `${randomUUID()}Aa1`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: {
      full_name: 'RLS M10 Member', crew_role: 'producer', org_name: 'RLS M10 Films', country: 'GB', locale: 'en', consent_version: '2026-11-01' } });
    if (error) throw new Error(`createUser failed: ${error.message}`);
    member = data.user;
    memberClient = createClient(URL, PUBLISHABLE, options);
    const signIn = await memberClient.auth.signInWithPassword({ email, password });
    if (signIn.error) throw new Error(`sign-in failed: ${signIn.error.message}`);
  });

  after(async () => {
    if (!member) return;
    const { data: profile } = await admin.from('profile').select('producer_org_id').eq('user_id', member.id).maybeSingle();
    for (const table of ['consent', 'profile', 'user_account']) await admin.from(table).delete().eq('user_id', member.id);
    if (profile?.producer_org_id) await admin.from('producer_organisation').delete().eq('producer_org_id', profile.producer_org_id);
    await admin.auth.admin.deleteUser(member.id);
  });

  test('D4, BR-001: with the publishable key, the pending photo cai-rang/02.jpg is not readable', async () => {
    await readsNothing(anon, 'location_image', (q) => q.eq('image_url', PHOTO_URL).neq('status', 'approved'));
  });

  test('D4, BR-001: a signed-in member reads no location_image that is not approved', async () => {
    await readsNothing(memberClient, 'location_image', (q) => q.neq('status', 'approved'));
  });

  test('FR-001: anon and a signed-in member read 0 moderation items', async () => {
    await readsNothing(anon, 'moderation_item');
    await readsNothing(memberClient, 'moderation_item');
  });

  test('FR-002: a member cannot insert or update a moderation item directly', async () => {
    const ins = await memberClient.from('moderation_item').insert({ content_id: randomUUID(), content_type: 'org_profile', organisation_id: MEKONG,
      submitted_by: member.id, submitted_at: new Date().toISOString(), content_status: 'approved' });
    assert.ok(ins.error, 'insert refused');
    const upd = await memberClient.from('moderation_item').update({ content_status: 'approved' }).eq('content_id', PHOTO_ITEM).select('content_id');
    assert.ok(upd.error || (upd.data || []).length === 0, 'update refused or touches 0 rows');
    assert.equal((await seedItem()).content_status, 'pending');
  });

  test('FR-002, BR-005: a member calling app_decide_moderation is refused; the item stays pending and no content.* audit record is written', async () => {
    const before = (await contentAudit()).length;
    for (const [decision, reason] of [['approved', null], ['hidden', REASON]]) {
      const { error } = await memberClient.rpc('app_decide_moderation', { p_content_id: PHOTO_ITEM, p_decision: decision, p_reason: reason });
      assert.ok(refused(error), `${decision}: expected FORBIDDEN or 42501, got ${error?.code} ${error?.message}`);
    }
    const row = await seedItem();
    assert.equal(row.content_status, 'pending');
    assert.equal(row.decided_by, null);
    assert.equal((await contentAudit()).length, before);
  });

  test('FR-002: anon cannot execute app_decide_moderation (no EXECUTE grant)', async () => {
    const { error } = await anon.rpc('app_decide_moderation', { p_content_id: PHOTO_ITEM, p_decision: 'approved', p_reason: null });
    assert.ok(refused(error), `expected 42501, got ${error?.code} ${error?.message}`);
    assert.equal((await seedItem()).content_status, 'pending');
  });

  test('BR-001 (D1): a member cannot submit an organisation profile through app_save_org_profile; no moderation item is created', async () => {
    const count = async () => (await admin.from('moderation_item').select('content_id', { count: 'exact', head: true }).eq('organisation_id', MEKONG)).count;
    const before = await count();
    const { error } = await memberClient.rpc('app_save_org_profile', { p_org_id: MEKONG, p_fields: { capability_desc_en: 'RLS member text' } });
    assert.ok(refused(error), `expected FORBIDDEN or 42501, got ${error?.code} ${error?.message}`);
    assert.equal(await count(), before);
  });

  // T046 (slice 2): the member fixture has no select, insert, update or delete on audit_log, moderation_item, quarterly_report.
  // SR-413, BR-005, FR-009. The append-only trigger also holds for the secret-key client (US-4 Sc2).
  test('SR-413, BR-005: a signed-in member reads no audit_log, moderation_item or quarterly_report row', async () => {
    for (const table of ['audit_log', 'moderation_item', 'quarterly_report']) await readsNothing(memberClient, table);
  });

  test('SR-413, BR-005: a member cannot insert, update or delete audit_log, moderation_item or quarterly_report', async () => {
    const auditCount = async () => (await admin.from('audit_log').select('audit_log_id', { count: 'exact', head: true })).count;
    const before = await auditCount();
    const ins = await memberClient.from('audit_log').insert({ audit_log_id: randomUUID(), action: 'content.approve', admin_id: member.id,
      target_id: PHOTO_ITEM, logged_at: new Date().toISOString() });
    assert.ok(ins.error, 'audit_log insert refused');
    const insReport = await memberClient.from('quarterly_report').insert({ report_id: randomUUID(), period_start: '2027-01-01', period_end: '2027-03-31',
      demand_index: [], narrative_vi: 'x' });
    assert.ok(insReport.error, 'quarterly_report insert refused');
    for (const [table, key, patch] of [['audit_log', 'audit_log_id', { action: 'content.hide' }], ['moderation_item', 'content_id', { reason: 'member edit' }],
      ['quarterly_report', 'report_id', { narrative_vi: 'member edit' }]]) {
      const upd = await memberClient.from(table).update(patch).neq(key, randomUUID()).select(key);
      assert.ok(upd.error || (upd.data || []).length === 0, `${table} update refused or touches 0 rows`);
      const del = await memberClient.from(table).delete().neq(key, randomUUID()).select(key);
      assert.ok(del.error || (del.data || []).length === 0, `${table} delete refused or touches 0 rows`);
    }
    assert.equal(await auditCount(), before, 'no audit row added or removed');
  });

  test('BR-005 / US-4 Sc2: even the secret-key client cannot UPDATE or DELETE an audit record (append-only trigger)', async () => {
    const SEED_AUDIT = 'a17dcb42-e782-5007-8a6b-5a0e16a1ccaa';   // content.approve by Thu Hà, 12/09/2026
    const upd = await admin.from('audit_log').update({ action: 'content.hide' }).eq('audit_log_id', SEED_AUDIT).select('audit_log_id');
    assert.ok(upd.error && /append-only/i.test(upd.error.message), `update: expected append-only, got ${upd.error?.code} ${upd.error?.message}`);
    const del = await admin.from('audit_log').delete().eq('audit_log_id', SEED_AUDIT).select('audit_log_id');
    assert.ok(del.error && /append-only/i.test(del.error.message), `delete: expected append-only, got ${del.error?.code} ${del.error?.message}`);
    const row = (await admin.from('audit_log').select('action').eq('audit_log_id', SEED_AUDIT).single()).data;
    assert.equal(row.action, 'content.approve');
  });
});
