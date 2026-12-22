// Online checks of M4 for members on cinematch-dev (specs/007-m4-partners T057, US-4; BR-001, BR-005, FR-004).
// NOT part of `npm test`. Run: npm run test:rls (= node --env-file=.env --test tests/rls/*.test.js), by Nam Tran,
// with the migrations pushed and the seed loaded, and before the deactivation of Bến Xưa (quickstart slice 4 step 5).
// Member fixtures only (analysis I3): no partner or staff fixture, nobody signs in on another account's behalf.
// Accounts and projects made here are fixtures: created with the admin API (no email is sent) and removed afterwards
// with the secret key. The clean-up deletes what it can and prints what a trigger keeps; the next
// `node scripts/seed-supabase.mjs --reset` clears the rest. Keys only in .env; nothing secret is printed.
// The positive case (the private layer after both NDA rows) is checked offline by tests/unit/private-layer-data.test.js
// and in the browser (T060). tests/rls/rls.test.js is not changed.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUBLISHABLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY;
const options = { auth: { persistSession: false, autoRefreshToken: false } };

// Seed (data/seed): Bến Xưa Production Service and the request of The Last Ferry to it (accepted, both NDA rows)
const BEN_XUA = '67fc4355-67c0-55f3-a64b-1ad3381c6fdf';
const FERRY_TO_BEN_XUA = '0bf889da-e22c-5f2d-964f-50993f13e6c7';
const NDA_VERSION = 'NDA-2026.1';
const SIGNUP_METADATA = {
  full_name: 'RLS M4 Member', crew_role: 'producer', org_name: 'RLS M4 Films', country: 'GB', locale: 'en', consent_version: '2026-11-01'
};

let admin;
const accounts = [];
const projects = [];

const refused = (error) => Boolean(error) && (error.code === '42501' || /permission denied|FORBIDDEN/i.test(error.message || ''));
const raised = (error, code) => Boolean(error) && new RegExp(code).test(error.message || '');

/** A member fixture, signed in with the publishable key. */
async function member() {
  const email = `rls-m4-${randomUUID()}@example.test`;
  const password = `${randomUUID()}Aa1`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: SIGNUP_METADATA });
  if (error) throw new Error(`createUser failed: ${error.message}`);
  accounts.push(data.user.id);
  const client = createClient(URL, PUBLISHABLE, options);
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw new Error(`sign-in failed: ${signIn.error.message}`);
  return { id: data.user.id, client };
}

/** A member fixture that owns a new draft project. */
async function owner() {
  const fixture = await member();
  const { data: projectId, error } = await fixture.client.rpc('app_create_project', {
    p_project_name: `RLS M4 project ${randomUUID().slice(0, 8)}`, p_format: 'feature', p_segment: 'A'
  });
  assert.equal(error, null, error?.message);
  projects.push(projectId);
  return { ...fixture, projectId };
}

/** Rows a client can read; a refusal by GRANT (42501) counts as none. */
async function readable(client, table, filter) {
  const { data, error } = await filter(client.from(table).select('*')).limit(5);
  if (error) {
    assert.ok(refused(error), `${table}: unexpected ${error.code} ${error.message}`);
    return [];
  }
  return data;
}

describe('M4 member rights on cinematch-dev (npm run test:rls, T057)', () => {
  before(() => {
    const missing = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY'].filter(n => !process.env[n]);
    assert.deepEqual(missing, [], `Set ${missing.join(', ')} in .env (see .env.example)`);
    admin = createClient(URL, SECRET, options);
  });

  after(async () => {
    for (const id of projects) {
      // The fixture's requests carry no note, so no message; a request kept by a trigger is printed, not hidden
      const { error } = await admin.from('collab_request').delete().eq('project_id', id);
      if (error) console.log(`kept: collab_request of fixture project ${id} (${error.message}); the next --reset clears it`);
      for (const table of ['readiness_snapshot', 'project_province', 'project_member']) await admin.from(table).delete().eq('project_id', id);
      const { error: projectError } = await admin.from('project').delete().eq('project_id', id);
      if (projectError) console.log(`kept: fixture project ${id} (${projectError.message}); the next --reset clears it`);
    }
    for (const id of accounts) {
      const { data: profile } = await admin.from('profile').select('producer_org_id').eq('user_id', id).maybeSingle();
      for (const table of ['consent', 'profile', 'user_account']) await admin.from(table).delete().eq('user_id', id);
      if (profile?.producer_org_id) await admin.from('producer_organisation').delete().eq('producer_org_id', profile.producer_org_id);
      await admin.auth.admin.deleteUser(id);
    }
  });

  test('seed: the request of The Last Ferry to Bến Xưa is accepted with both NDA rows', async () => {
    const { data: request } = await admin.from('collab_request').select('status').eq('request_id', FERRY_TO_BEN_XUA).single();
    assert.equal(request.status, 'accepted');
    const { data: nda } = await admin.from('nda_acceptance').select('party, accepted').eq('request_id', FERRY_TO_BEN_XUA);
    assert.deepEqual(nda.filter(n => n.accepted).map(n => n.party).sort(), ['partner', 'producer']);
  });

  test('BR-001, FR-004: a member not on The Last Ferry reads 0 rows of Bến Xưa\'s private layer', async () => {
    const { client } = await member();
    assert.equal((await readable(client, 'organisation_private_layer', (q) => q.eq('org_id', BEN_XUA))).length, 0);
  });

  test('BR-001: a member not on The Last Ferry reads neither its request to Bến Xưa, nor its messages, nor its NDA rows', async () => {
    const { client } = await member();
    assert.equal((await readable(client, 'collab_request', (q) => q.eq('request_id', FERRY_TO_BEN_XUA))).length, 0, 'collab_request');
    assert.equal((await readable(client, 'collab_message', (q) => q.eq('request_id', FERRY_TO_BEN_XUA))).length, 0, 'collab_message');
    assert.equal((await readable(client, 'nda_acceptance', (q) => q.eq('request_id', FERRY_TO_BEN_XUA))).length, 0, 'nda_acceptance');
  });

  test('BR-001, BR-005: the fixture\'s own pending request to Bến Xưa opens nothing; app_accept_nda is refused and a direct NDA insert is refused', async () => {
    const { client, projectId } = await owner();
    const { data: sent, error } = await client.rpc('app_send_collab_request', { p_project_id: projectId, p_org_id: BEN_XUA, p_services: ['crew'], p_note: null });
    assert.equal(error, null, error?.message);
    assert.equal(sent.status, 'pending');
    assert.equal((await readable(client, 'organisation_private_layer', (q) => q.eq('org_id', BEN_XUA))).length, 0, 'still no private layer');
    const { error: ndaError } = await client.rpc('app_accept_nda', { p_request_id: sent.request_id, p_nda_version: NDA_VERSION });
    assert.ok(raised(ndaError, 'INVALID_STATE'), `the producer NDA waits for the partner: got ${ndaError?.message}`);
    const { error: direct } = await client.from('nda_acceptance').insert({ nda_acceptance_id: randomUUID(), request_id: sent.request_id, party: 'producer',
      nda_version: NDA_VERSION, accepted: true, accepted_at: new Date().toISOString() });
    assert.ok(direct, 'a direct insert is refused');
    const { data: rows } = await admin.from('nda_acceptance').select('nda_acceptance_id').eq('request_id', sent.request_id);
    assert.deepEqual(rows, []);
  });

  test('BR-005: the producer cannot answer as the partner, cannot confirm a pending request and cannot change its status directly', async () => {
    const { client, projectId } = await owner();
    const { data: sent, error } = await client.rpc('app_send_collab_request', { p_project_id: projectId, p_org_id: BEN_XUA, p_services: ['crew'], p_note: null });
    assert.equal(error, null, error?.message);
    const { error: respond } = await client.rpc('app_respond_collab_request', { p_request_id: sent.request_id, p_decision: 'accepted', p_note: null,
      p_nda_accepted: true, p_nda_version: NDA_VERSION });
    assert.ok(raised(respond, 'FORBIDDEN'), `only the partner responds: got ${respond?.message}`);
    const { error: confirm } = await client.rpc('app_confirm_collab_request', { p_request_id: sent.request_id });
    assert.ok(raised(confirm, 'INVALID_STATE'), `confirm needs an accepted request: got ${confirm?.message}`);
    const { data: updated, error: update } = await client.from('collab_request').update({ status: 'confirmed' }).eq('request_id', sent.request_id).select('request_id');
    assert.ok(update || (updated || []).length === 0, 'a direct update is refused or touches 0 rows');
    const { data: row } = await admin.from('collab_request').select('status, confirmed_at').eq('request_id', sent.request_id).single();
    assert.deepEqual(row, { status: 'pending', confirmed_at: null });
    const { data: nda } = await admin.from('nda_acceptance').select('nda_acceptance_id').eq('request_id', sent.request_id);
    assert.deepEqual(nda, [], 'no partner NDA row was written');
  });

  test('BR-004, Q3: a member cannot decide a verification, switch the Article 13 flag or invite a partner, and reads no verification or invitation row', async () => {
    const { client } = await member();
    const { data: pending } = await admin.from('verification_request').select('request_id').eq('status', 'pending').limit(1);
    const target = pending?.[0]?.request_id ?? randomUUID();
    const { error: decide } = await client.rpc('app_decide_verification', { p_request_id: target, p_decision: 'approved', p_reason: null });
    assert.ok(raised(decide, 'FORBIDDEN') || refused(decide), `app_decide_verification: got ${decide?.message}`);
    const { data: art13Before } = await admin.from('organisation').select('art13_eligible').eq('org_id', BEN_XUA).single();
    const { error: art13 } = await client.rpc('app_set_art13', { p_org_id: BEN_XUA, p_on: !art13Before.art13_eligible, p_business_line_confirmed: true });
    assert.ok(raised(art13, 'FORBIDDEN') || refused(art13), `app_set_art13: got ${art13?.message}`);
    const { data: art13After } = await admin.from('organisation').select('art13_eligible').eq('org_id', BEN_XUA).single();
    assert.equal(art13After.art13_eligible, art13Before.art13_eligible);
    const { error: invite } = await client.rpc('app_create_partner_invitation', { p_org_id: BEN_XUA, p_org: null, p_email: `rls-m4-${randomUUID()}@example.test` });
    assert.ok(raised(invite, 'FORBIDDEN') || refused(invite), `app_create_partner_invitation: got ${invite?.message}`);
    assert.equal((await readable(client, 'verification_request', (q) => q)).length, 0, 'verification_request');
    assert.equal((await readable(client, 'partner_invitation', (q) => q)).length, 0, 'partner_invitation');
    if (pending?.[0]) {
      const { data: still } = await admin.from('verification_request').select('status').eq('request_id', target).single();
      assert.equal(still.status, 'pending');
    }
  });
});
