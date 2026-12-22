import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { getOne, query, closeDatabase } from '../../lib/db/client.js';
import { callPublic } from './admin-helpers.js';

// T023 (specs/010-m10-backoffice): the moderation routes on node:sqlite with the seed (contracts/moderation-api.contract.md).
// FR-001, FR-002, FR-008, BR-001, BR-002, BR-005, D4, SR-371. The role comes from x-mock-role (NODE_ENV=test only).
// Route modules are imported per call, so each test reports its own failure until the module exists.
const STAFF = '515529a9-46d9-559c-aab4-e5fb31eedeea';   // default mock vfda_staff (Nguyễn Thị Thu Hà)
const TUAN = '1396ef42-92a1-55ca-bfd0-199050d5411b';    // partner of Mekong Frame Co., author of the seed items
const ORG_ITEM = '54649af7-01c2-5a09-94ef-afdcc54b7efb'; // pending org_profile of Mekong Frame Co.
const PHOTO_ITEM = 'e3f7e9d8-70ea-5759-90fa-483610f325b9'; // pending cai-rang/02.jpg
const DECIDED = 'a79d7371-885f-58d3-9713-4629f93c580f';  // approved in the seed
const PHOTO_URL = 'https://storage.cinematch.example/locations/cai-rang/02.jpg';
const REASON = 'The usage right of this photo is not shown; please upload the licence.';

const ROUTES = {
  queue: '../../app/api/admin/moderation/route.js',
  item: '../../app/api/admin/moderation/[id]/route.js',
  decision: '../../app/api/admin/moderation/[id]/decision/route.js'
};

async function call(route, method, { id, role = 'vfda_staff', body, query: qs = '' } = {}) {
  const mod = await import(ROUTES[route]);
  const headers = { 'content-type': 'application/json' };
  if (role) headers['x-mock-role'] = role;
  const path = `/api/admin/moderation${id ? `/${id}` : ''}${route === 'decision' ? '/decision' : ''}${qs}`;
  const req = new Request(`http://localhost:3000${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return mod[method](req, { params: id ? { id } : {} });
}
const auditOf = (id) => query('SELECT * FROM audit_log WHERE target_id = ?', [id]);
const status = (id) => getOne('SELECT content_status AS v FROM moderation_item WHERE content_id = ?', [id]).v;
const hiddenNotes = () => query("SELECT * FROM notification WHERE event_type = 'moderation.hidden'");

describe('Moderation routes on node:sqlite (T023)', () => {
  beforeEach(() => closeDatabase());

  test('FR-001, FR-002 / SR-371: member and partner get 403 on every moderation route; signed out gets 401', async () => {
    const cases = [['queue', 'GET', {}], ['item', 'GET', { id: PHOTO_ITEM }], ['decision', 'POST', { id: PHOTO_ITEM, body: { decision: 'approved' } }]];
    for (const [route, method, options] of cases) {
      for (const role of ['member', 'partner', 'vfda_legal']) {
        assert.equal((await call(route, method, { ...options, role })).status, 403, `${role} ${method} ${route}`);
      }
      assert.equal((await call(route, method, { ...options, role: null })).status, 401, `guest ${method} ${route}`);
    }
    assert.equal(status(PHOTO_ITEM), 'pending', 'nothing decided by a refused call');
    assert.equal(auditOf(PHOTO_ITEM).length, 0);
  });

  test('FR-001: GET /api/admin/moderation lists pending items oldest first with the contract fields', async () => {
    const res = await call('queue', 'GET');
    assert.equal(res.status, 200);
    const body = await res.json();
    const seed = query("SELECT content_id FROM moderation_item WHERE content_status = 'pending' ORDER BY submitted_at ASC").map(r => r.content_id);
    assert.deepEqual(body.items.map(i => i.content_id), seed);
    assert.equal(body.pending, seed.length);
    for (const key of ['content_id', 'content_type', 'target_name', 'submitted_by_name', 'submitted_at', 'resubmitted']) {
      assert.ok(key in body.items[0], key);
    }
    assert.ok('last_decision_at' in body);
  });

  test('FR-001: ?type=location_image lists photos only; ?type=showcase is refused with 422', async () => {
    const photos = await (await call('queue', 'GET', { query: '?type=location_image' })).json();
    assert.deepEqual(photos.items.map(i => i.content_id), [PHOTO_ITEM]);
    const res = await call('queue', 'GET', { query: '?type=showcase' });
    assert.equal(res.status, 422);
    assert.equal((await res.json()).fields?.type, 'moderation.error.type');
  });

  test('FR-001 / SC-38 #8: GET /api/admin/moderation/:id compares the public and the submitted text; unknown or malformed id → 404', async () => {
    const res = await call('item', 'GET', { id: ORG_ITEM });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.content_type, 'org_profile');
    assert.ok(Array.isArray(body.compare) && body.compare.length > 0);
    assert.ok(body.compare.some(r => r.changed === true), 'at least one changed field is marked');
    assert.equal((await call('item', 'GET', { id: '00000000-0000-4000-8000-000000000000' })).status, 404);
    assert.equal((await call('item', 'GET', { id: 'not-a-uuid' })).status, 404);
  });

  test('BR-002 / US-1 Sc2: Hide without a reason, or with fewer than 10 characters, answers 422 fields.reason and changes nothing', async () => {
    for (const body of [{ decision: 'hidden' }, { decision: 'hidden', reason: '' }, { decision: 'hidden', reason: 'too short' }]) {
      const res = await call('decision', 'POST', { id: PHOTO_ITEM, body });
      assert.equal(res.status, 422, JSON.stringify(body));
      assert.equal((await res.json()).fields?.reason, 'moderation.error.reason');
    }
    assert.equal(status(PHOTO_ITEM), 'pending');
    assert.equal(auditOf(PHOTO_ITEM).length, 0);
    assert.equal(hiddenNotes().length, 0, 'no notice sent for a refused hide');
  });

  test('BR-002: Hide with a reason answers 200 and the author (submitted_by) gets one moderation.hidden notice with the reason', async () => {
    const res = await call('decision', 'POST', { id: PHOTO_ITEM, body: { decision: 'hidden', reason: REASON } });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.content_status, 'hidden');
    const notes = hiddenNotes();
    assert.equal(notes.length, 1);
    assert.equal(notes[0].recipient_id, TUAN);
    assert.equal(JSON.parse(notes[0].payload).reason, REASON);
  });

  test('FR-002, BR-005 / US-1 Sc3: Approve answers 200 with audit_log_id — exactly one content.approve record by the staff member', async () => {
    const res = await call('decision', 'POST', { id: ORG_ITEM, body: { decision: 'approved' } });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.content_id, ORG_ITEM);
    assert.equal(body.content_status, 'approved');
    const rows = auditOf(ORG_ITEM);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].action, 'content.approve');
    assert.equal(rows[0].admin_id, STAFF);
    assert.equal(body.audit_log_id, rows[0].audit_log_id);
  });

  test('BR-005: every decision has exactly one audit row — two decisions, two rows, one per item', async () => {
    await call('decision', 'POST', { id: ORG_ITEM, body: { decision: 'approved' } });
    await call('decision', 'POST', { id: PHOTO_ITEM, body: { decision: 'hidden', reason: REASON } });
    assert.deepEqual(auditOf(ORG_ITEM).map(r => r.action), ['content.approve']);
    assert.deepEqual(auditOf(PHOTO_ITEM).map(r => r.action), ['content.hide']);
  });

  test('FR-002: deciding an item that is no longer pending answers 409 NOT_PENDING and writes no record', async () => {
    // The seed already holds the record of the item's earlier approval (FR-002); the refused decision adds none.
    const before = auditOf(DECIDED).length;
    const res = await call('decision', 'POST', { id: DECIDED, body: { decision: 'hidden', reason: REASON } });
    assert.equal(res.status, 409);
    assert.equal((await res.json()).error, 'NOT_PENDING');
    assert.equal(auditOf(DECIDED).length, before);
  });

  test('D4, BR-001: the pending photo is not on GET /api/locations/cai-rang; after Approve it is', async () => {
    const urls = async () => ((await (await callPublic('cai-rang')).json()).images || []).map(i => i.image_url);
    assert.equal((await urls()).includes(PHOTO_URL), false);
    assert.equal((await call('decision', 'POST', { id: PHOTO_ITEM, body: { decision: 'approved' } })).status, 200);
    assert.equal((await urls()).includes(PHOTO_URL), true);
  });

  test('FR-001, FR-002: every moderation route is force-dynamic', async () => {
    for (const path of Object.values(ROUTES)) {
      assert.equal((await import(path)).dynamic, 'force-dynamic', path);
    }
  });
});
