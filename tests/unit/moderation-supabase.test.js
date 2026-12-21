import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { fakeSupabase, useFakes, resetFakes } from '../contracts/supabase-fake.js';

// T022 (specs/010-m10-backoffice): the Supabase source of moderation and of the partner save, with the fake client.
// FR-001, FR-002, BR-001, BR-002, D1. The fake does not simulate RLS or the SQL functions: these tests check what the
// code asks for (table, filters, RPC and its arguments) and the shapes it returns. The SQL itself is checked by T021
// statically, on PGlite by the code task, and online by tests/rls/m10-rls.test.js.
const PARTNER = '11111111-1111-4111-8111-111111111111';
const STAFF = '22222222-2222-4222-8222-222222222222';
const MEMBER = '33333333-3333-4333-8333-333333333333';
const ORG = '44444444-4444-4444-8444-444444444444';
const ITEM_OLD = '55555555-5555-4555-8555-555555555555';
const ITEM_NEW = '66666666-6666-4666-8666-666666666666';
const ITEM_DONE = '77777777-7777-4777-8777-777777777777';
const AUDIT = '88888888-8888-4888-8888-888888888888';
const REASON = 'The usage right of this photo is not shown; please upload the licence.';

const STAFF_SESSION = { role: 'vfda_staff', isAuthenticated: true, userId: STAFF };
const PARTNER_SESSION = { role: 'partner', isAuthenticated: true, userId: PARTNER };

function fakes({ user = { id: STAFF }, rpc = {} } = {}) {
  const tables = {
    user_account: [
      { user_id: PARTNER, role: 'partner', account_status: 'active', email: 'partner@example.test' },
      { user_id: STAFF, role: 'vfda_staff', account_status: 'active', email: 'staff@example.test' },
      { user_id: MEMBER, role: 'member', account_status: 'active', email: 'member@example.test' }
    ],
    profile: [{ user_id: PARTNER, full_name: 'Tuấn' }, { user_id: STAFF, full_name: 'Thu Hà' }],
    organisation_user: [{ org_id: ORG, user_id: PARTNER, added_at: '2026-06-01T09:00:00+07:00' }],
    organisation: [{ org_id: ORG, slug: 'mekong', org_name: 'Mekong Frame Co.', legal_form: 'Công ty TNHH', founded_year: 2019, hq_province: 30,
      service_groups: ['full_production'], provinces: [30], verified_at: null, verified_until: null, art13_eligible: false, org_status: 'active' }],
    organisation_member_layer: [{ org_id: ORG, capability_desc_vi: 'Cũ', capability_desc_en: 'Old', portfolio: [], intl_project_count: 2, working_languages: ['en'] }],
    organisation_private_layer: [],
    moderation_item: [
      { content_id: ITEM_NEW, content_type: 'location_image', organisation_id: null, location_image_id: 'https://x/cai-rang/02.jpg', submitted_by: PARTNER,
        submitted_at: '2026-09-27T11:05:00+07:00', content_status: 'pending', reason: null, decided_by: null, decided_at: null, submitted_content: null },
      { content_id: ITEM_OLD, content_type: 'org_profile', organisation_id: ORG, location_image_id: null, submitted_by: PARTNER,
        submitted_at: '2026-09-26T16:20:00+07:00', content_status: 'pending', reason: null, decided_by: null, decided_at: null,
        submitted_content: { capability_desc_en: 'New', resubmissions: 1 } },
      { content_id: ITEM_DONE, content_type: 'org_profile', organisation_id: ORG, location_image_id: null, submitted_by: PARTNER,
        submitted_at: '2026-09-11T10:00:00+07:00', content_status: 'approved', reason: null, decided_by: STAFF, decided_at: '2026-09-12T09:30:00+07:00',
        submitted_content: { capability_desc_en: 'Old', resubmissions: 0 } }
    ],
    notification: [], email_delivery: []
  };
  const handlers = {
    app_decide_moderation: (args) => ({ data: { content_id: args.p_content_id, content_status: args.p_decision, audit_log_id: AUDIT }, error: null }),
    app_save_org_profile: () => ({ data: { content_id: ITEM_OLD, pending: true, private_saved: true }, error: null }),
    ...rpc
  };
  const userClient = fakeSupabase({ user, tables, rpc: handlers });
  const admin = fakeSupabase({ user, store: userClient.tables, rpc: handlers });
  return { userClient, admin };
}
async function use(options) { const f = fakes(options); await useFakes({ user: f.userClient, admin: f.admin }); return f; }
const moderation = () => import('../../lib/db/moderation.js');
const rpcCalls = (client, name) => client.calls.filter(c => c.rpc === name);
const req = (url, method = 'GET', body) => new Request(`http://localhost:3000${url}`, { method, headers: { 'content-type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body) });

describe('Moderation on Supabase, fake client (T022)', () => {
  afterEach(resetFakes);

  test('FR-001: listQueue reads pending moderation items, oldest first', async () => {
    const { userClient } = await use();
    const out = await (await moderation()).listQueue(STAFF_SESSION, {});
    assert.deepEqual(out.items.map(i => i.content_id), [ITEM_OLD, ITEM_NEW]);
    assert.equal(out.pending, 2);
    const read = userClient.calls.find(c => c.table === 'moderation_item');
    assert.ok(read, 'moderation_item is read');
    assert.ok(read.filters.some(([kind, col, val]) => kind === 'eq' && col === 'content_status' && val === 'pending'));
  });

  test('FR-001: listQueue filters by type', async () => {
    await use();
    const out = await (await moderation()).listQueue(STAFF_SESSION, { type: 'location_image' });
    assert.deepEqual(out.items.map(i => i.content_id), [ITEM_NEW]);
  });

  test('FR-002, BR-002: decide calls app_decide_moderation with the id, the decision and the trimmed reason, and returns its answer', async () => {
    const { userClient } = await use();
    const out = await (await moderation()).decide(STAFF_SESSION, ITEM_NEW, { decision: 'hidden', reason: `  ${REASON}  ` });
    assert.deepEqual(out, { content_id: ITEM_NEW, content_status: 'hidden', audit_log_id: AUDIT });
    const [call] = rpcCalls(userClient, 'app_decide_moderation');
    assert.deepEqual(call.args, { p_content_id: ITEM_NEW, p_decision: 'hidden', p_reason: REASON });
  });

  test('BR-002 / US-1 Sc2: a hide without a reason of 10 characters is refused before any RPC call', async () => {
    const { userClient } = await use();
    for (const reason of [undefined, '', 'too short']) {
      await assert.rejects(() => moderation().then(m => m.decide(STAFF_SESSION, ITEM_NEW, { decision: 'hidden', reason })),
        (e) => e.code === 'VALIDATION_ERROR' && e.fields?.reason === 'moderation.error.reason');
    }
    assert.equal(rpcCalls(userClient, 'app_decide_moderation').length, 0);
  });

  test('FR-002: the function errors NOT_PENDING and FORBIDDEN keep their codes', async () => {
    await use({ rpc: { app_decide_moderation: () => ({ data: null, error: { code: 'P0001', message: 'NOT_PENDING' } }) } });
    await assert.rejects(() => moderation().then(m => m.decide(STAFF_SESSION, ITEM_DONE, { decision: 'approved' })), (e) => e.code === 'NOT_PENDING');
    await resetFakes();
    await use({ rpc: { app_decide_moderation: () => ({ data: null, error: { code: '42501', message: 'permission denied' } }) } });
    await assert.rejects(() => moderation().then(m => m.decide(STAFF_SESSION, ITEM_NEW, { decision: 'approved' })), (e) => e.code === 'FORBIDDEN');
  });

  test('BR-001 (D1): the partner save goes through app_save_org_profile and answers pending with the item id', async () => {
    const { userClient } = await use({ user: { id: PARTNER } });
    const { saveOrgProfile } = await import('../../lib/db/partners.js');
    const out = await saveOrgProfile(PARTNER_SESSION, { capability_desc_en: 'New', rate_card: [{ item: 'Fixer', amount: 1, unit: 'day' }] });
    assert.equal(out.pending, true);
    assert.equal(out.content_id, ITEM_OLD);
    assert.equal(out.private_saved, true);
    assert.equal(rpcCalls(userClient, 'app_save_org_profile').length, 1);
    assert.equal(userClient.tables.organisation_member_layer[0].capability_desc_en, 'Old', 'nothing written to the live layer by the client');
  });

  test('BR-001 (D1): PATCH /api/partners/me answers 200 { pending: true, content_id, private_saved }', async () => {
    await use({ user: { id: PARTNER } });
    const route = await import('../../app/api/partners/me/route.js');
    const res = await route.PATCH(req('/api/partners/me', 'PATCH', { capability_desc_en: 'New' }));
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.pending, true);
    assert.equal(body.content_id, ITEM_OLD);
    assert.equal(typeof body.private_saved, 'boolean');
  });

  test('FR-002 / SR-371: a partner or a member signed in through Supabase gets 403 on the decision route; the function is never called', async () => {
    for (const id of [PARTNER, MEMBER]) {
      const { userClient } = await use({ user: { id } });
      const route = await import('../../app/api/admin/moderation/[id]/decision/route.js');
      const res = await route.POST(req(`/api/admin/moderation/${ITEM_NEW}/decision`, 'POST', { decision: 'approved' }), { params: { id: ITEM_NEW } });
      assert.equal(res.status, 403, id);
      assert.equal(rpcCalls(userClient, 'app_decide_moderation').length, 0);
      await resetFakes();
    }
  });

  test('BR-002: after a hide through the route, the author (submitted_by) gets one moderation.hidden notification with the reason', async () => {
    const { userClient } = await use({ user: { id: STAFF } });
    const route = await import('../../app/api/admin/moderation/[id]/decision/route.js');
    const res = await route.POST(req(`/api/admin/moderation/${ITEM_NEW}/decision`, 'POST', { decision: 'hidden', reason: REASON }), { params: { id: ITEM_NEW } });
    assert.equal(res.status, 200);
    const notes = userClient.tables.notification.filter(n => n.event_type === 'moderation.hidden');
    assert.equal(notes.length, 1);
    assert.equal(notes[0].recipient_id, PARTNER);
    assert.equal(notes[0].payload.reason, REASON);
  });
});
