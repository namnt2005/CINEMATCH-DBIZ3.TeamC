// Online checks of M3 compare and shortlist on cinematch-dev (specs/011-m3-compare T036; FR-018, decisions 8–10) and of
// v_province_readiness (T050; FR-019, BR-007, Q4, decision 3).
// NOT part of `npm test`. Run: npm run test:rls (= node --env-file=.env --test tests/rls/*.test.js), by Nam Tran,
// after `npx supabase db push` of 20261223000100_m3_compare_province.sql and the reseed. Member fixtures only: two
// member accounts made with the admin API (no email is sent), removed afterwards with the secret key; the next
// `node scripts/seed-supabase.mjs --reset` clears anything a trigger keeps. Keys only in .env; nothing secret is printed.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUBLISHABLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY;
const options = { auth: { persistSession: false, autoRefreshToken: false } };

const TRANG_AN = '607132bd-b05b-52c6-900f-5f2928c17a9e';   // published
const TAM_COC = '29b80495-6dbd-5d4f-b320-96ae8ccf0729';    // published
const SIGNUP_METADATA = {
  full_name: 'RLS M3 Member', crew_role: 'producer', org_name: 'RLS M3 Films', country: 'GB', locale: 'en', consent_version: '2026-11-01'
};

let admin;
const accounts = [];
const projects = [];
const raised = (error, code) => Boolean(error) && new RegExp(code).test(error.message || '');

async function member() {
  const email = `rls-m3-${randomUUID()}@example.test`;
  const password = `${randomUUID()}Aa1`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: SIGNUP_METADATA });
  if (error) throw new Error(`createUser failed: ${error.message}`);
  accounts.push(data.user.id);
  const client = createClient(URL, PUBLISHABLE, options);
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw new Error(`sign-in failed: ${signIn.error.message}`);
  return { id: data.user.id, email, client };
}

async function owner() {
  const fixture = await member();
  const { data: projectId, error } = await fixture.client.rpc('app_create_project', {
    p_project_name: `RLS M3 project ${randomUUID().slice(0, 8)}`, p_format: 'feature', p_segment: 'A'
  });
  assert.equal(error, null, error?.message);
  projects.push(projectId);
  return { ...fixture, projectId };
}

describe('M3 shortlist rights on cinematch-dev (npm run test:rls, T036)', () => {
  let a;
  let b;

  before(async () => {
    const missing = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY'].filter(n => !process.env[n]);
    assert.deepEqual(missing, [], `Set ${missing.join(', ')} in .env (see .env.example)`);
    admin = createClient(URL, SECRET, options);
    a = await owner();
    b = await member();
  });

  after(async () => {
    for (const id of projects) {
      for (const table of ['project_shortlist', 'readiness_snapshot', 'project_province', 'project_member']) await admin.from(table).delete().eq('project_id', id);
      const { error } = await admin.from('project').delete().eq('project_id', id);
      if (error) console.log(`kept: fixture project ${id} (${error.message}); the next --reset clears it`);
    }
    for (const id of accounts) {
      const { data: profile } = await admin.from('profile').select('producer_org_id').eq('user_id', id).maybeSingle();
      for (const table of ['consent', 'profile', 'user_account']) await admin.from(table).delete().eq('user_id', id);
      if (profile?.producer_org_id) await admin.from('producer_organisation').delete().eq('producer_org_id', profile.producer_org_id);
      await admin.auth.admin.deleteUser(id);
    }
  });

  test('FR-018: a member cannot set a shortlist on a project they are not in (PROJECT_NOT_FOUND)', async () => {
    const { error } = await b.client.rpc('app_set_shortlist', { p_project: a.projectId, p_location: TRANG_AN, p_role: 'primary' });
    assert.ok(raised(error, 'PROJECT_NOT_FOUND'), error?.message);
  });

  test('decision 9: the owner sets primary (score 75), a second primary demotes the first', async () => {
    const first = await a.client.rpc('app_set_shortlist', { p_project: a.projectId, p_location: TRANG_AN, p_role: 'primary' });
    assert.equal(first.error, null, first.error?.message);
    assert.equal(Number(first.data.locations_score), 75);
    const second = await a.client.rpc('app_set_shortlist', { p_project: a.projectId, p_location: TAM_COC, p_role: 'primary' });
    assert.equal(second.error, null, second.error?.message);
    assert.equal(second.data.demoted_location_id, TRANG_AN);
    assert.equal(Number(second.data.locations_score), 100);
  });

  test('decision 9: a view member is refused (FORBIDDEN)', async () => {
    const invite = await a.client.rpc('app_invite_member', { p_project_id: a.projectId, p_email: b.email, p_permission: 'view' });
    assert.equal(invite.error, null, invite.error?.message);
    const { data: row } = await admin.from('project_member').select('member_id').eq('project_id', a.projectId).eq('invitee_email', b.email).single();
    const accept = await b.client.rpc('app_accept_invitation', { p_member_id: row.member_id });
    assert.equal(accept.error, null, accept.error?.message);
    const { error } = await b.client.rpc('app_set_shortlist', { p_project: a.projectId, p_location: TRANG_AN, p_role: 'backup' });
    assert.ok(raised(error, 'FORBIDDEN'), error?.message);
  });

  test('decision 10 / RLS unchanged: no direct update or delete of project_shortlist by the owner', async () => {
    const upd = await a.client.from('project_shortlist').update({ role: 'backup' }).eq('project_id', a.projectId).select();
    assert.ok(upd.error || (upd.data ?? []).length === 0, 'no row updated');
    const del = await a.client.from('project_shortlist').delete().eq('project_id', a.projectId).select();
    assert.ok(del.error || (del.data ?? []).length === 0, 'no row deleted');
    const { data } = await admin.from('project_shortlist').select('role').eq('project_id', a.projectId);
    assert.equal(data.length, 2);
  });

  // T050 (FR-019, BR-007, Q4, decision 3): the province view is granted to authenticated only
  test('Q4 / decision 3: a guest (publishable key, no session) reads no row of v_province_readiness', async () => {
    const guest = createClient(URL, PUBLISHABLE, options);
    const { data, error } = await guest.from('v_province_readiness').select('province_id, readiness_index');
    assert.ok(error || (data ?? []).length === 0, `a guest read ${data?.length} rows`);
  });

  test('FR-019: a signed-in member reads 34 rows, each with its sample sizes', async () => {
    const { data, error } = await b.client.from('v_province_readiness').select('province_id, c1_n, c2_n, c3_n, c4_n, components_used, readiness_index');
    assert.equal(error, null, error?.message);
    assert.equal(data.length, 34);
    for (const row of data) for (const k of ['c1_n', 'c2_n', 'c3_n', 'c4_n']) assert.ok(Number.isInteger(Number(row[k])), `${k} present`);
  });
});
