import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { getDb, getOne, query, closeDatabase } from '../../lib/db/client.js';

// T020 (specs/010-m10-backoffice): moderation on node:sqlite with the seed.
// US-1 Sc1–3, FR-001, FR-002, FR-008, BR-001, BR-002, BR-005, decisions D1 (submitted version), D2 (audit by trigger),
// D4 (photos). Expected values come from the seed rows read here, never from the scenario text alone.
const partners = () => import('../../lib/db/partners.js');
const moderation = () => import('../../lib/db/moderation.js');
const locationDetail = () => import('../../lib/db/location-detail.js');

const TUAN = { role: 'partner', isAuthenticated: true, userId: '1396ef42-92a1-55ca-bfd0-199050d5411b' };   // Mekong Frame Co.
const YUI = { role: 'member', isAuthenticated: true, userId: '118de3c8-88eb-5003-a2f9-26bbdd0186ae' };
const THU_HA = { role: 'vfda_staff', isAuthenticated: true, userId: '515529a9-46d9-559c-aab4-e5fb31eedeea' };
const MEKONG = '35683fa1-af07-55a0-8bdd-276a37becc29';
const PHOTO_ITEM = 'e3f7e9d8-70ea-5759-90fa-483610f325b9';   // cai-rang/02.jpg, pending in the seed
const PHOTO_URL = 'https://storage.cinematch.example/locations/cai-rang/02.jpg';
const NEW_EN = 'Production, logistics and drone crews across the Mekong Delta.';
const NEW_NAME = 'Mekong Frame Studio';
const REASON = 'The usage right of this photo is not shown; please upload the licence.';

const json = (v) => (typeof v === 'string' ? JSON.parse(v) : v);
const pendingOf = (orgId) => query("SELECT * FROM moderation_item WHERE organisation_id = ? AND content_status = 'pending'", [orgId]);
const item = (id) => getOne('SELECT * FROM moderation_item WHERE content_id = ?', [id]);
const liveName = () => getOne('SELECT org_name AS v FROM organisation WHERE org_id = ?', [MEKONG]).v;
const liveEn = () => getOne('SELECT capability_desc_en AS v FROM organisation_member_layer WHERE org_id = ?', [MEKONG]).v;
const auditOf = (targetId) => query('SELECT * FROM audit_log WHERE target_id = ?', [targetId]);
const imageUrls = async () => ((await (await locationDetail()).getLocationDetail('cai-rang'))?.images || []).map(i => i.image_url);

/** The partner submits a new public name and English description, and a private rate card. */
async function partnerSaves(extra = {}) {
  const { saveOrgProfile } = await partners();
  return saveOrgProfile(TUAN, { org_name: NEW_NAME, capability_desc_en: NEW_EN, rate_card: [{ item: 'Fixer', amount: 2500000, unit: 'day' }], ...extra });
}

describe('Moderation on node:sqlite (T020)', () => {
  beforeEach(() => closeDatabase());   // every test starts from the clean seed

  test('BR-001 / US-1 Sc1 (D1): a partner save makes exactly one pending org_profile item that holds the submitted text', async () => {
    const seedName = liveName();
    const seedEn = liveEn();
    const out = await partnerSaves();
    const pending = pendingOf(MEKONG);
    assert.equal(pending.length, 1, 'one pending item per organisation');
    assert.equal(pending[0].content_type, 'org_profile');
    assert.equal(pending[0].submitted_by, TUAN.userId);
    const submitted = json(pending[0].submitted_content);
    assert.equal(submitted.capability_desc_en, NEW_EN);
    assert.equal(submitted.org_name, NEW_NAME);
    assert.equal('rate_card' in submitted, false, 'the private layer is never in the snapshot');
    assert.equal(out.pending, true);
    assert.equal(out.content_id, pending[0].content_id);
    assert.equal(liveName(), seedName, 'organisation keeps the approved name');
    assert.equal(liveEn(), seedEn, 'member layer keeps the approved text');
  });

  test('BR-001 / US-1 Sc1: the directory and the profile still show the last approved version after a save', async () => {
    const { getProfile, listDirectory } = await partners();
    const before = await getProfile(YUI, 'mekong');
    await partnerSaves();
    const guest = await getProfile(null, 'mekong');
    const member = await getProfile(YUI, 'mekong');
    assert.equal(guest.public.org_name, before.public.org_name);
    assert.equal(member.public.org_name, before.public.org_name);
    assert.equal(member.member.capability_desc_en, before.member.capability_desc_en);
    const directory = await listDirectory(YUI, {});
    assert.equal(directory.organisations.some(o => o.org_name === NEW_NAME), false, 'the submitted name is not in the directory');
  });

  test('BR-001 (D1): the private layer (rate card) is saved at once, outside moderation', async () => {
    await partnerSaves();
    const rate = json(getOne('SELECT rate_card AS v FROM organisation_private_layer WHERE org_id = ?', [MEKONG]).v);
    assert.equal(rate[0].item, 'Fixer');
  });

  test('Edge case / SR-385 (D1): a second save updates the same pending item — resubmissions + 1 and a new submitted_at', async () => {
    await partnerSaves();
    const first = pendingOf(MEKONG)[0];
    await partnerSaves({ capability_desc_en: `${NEW_EN} Second version.` });
    const after = pendingOf(MEKONG);
    assert.equal(after.length, 1);
    assert.equal(after[0].content_id, first.content_id, 'the same row');
    assert.equal(json(after[0].submitted_content).capability_desc_en, `${NEW_EN} Second version.`);
    assert.equal(json(after[0].submitted_content).resubmissions, json(first.submitted_content).resubmissions + 1);
    assert.ok(after[0].submitted_at >= first.submitted_at);
  });

  test('BR-001: a member cannot submit an organisation profile; no item is created', async () => {
    const { saveOrgProfile } = await partners();
    const count = query('SELECT content_id FROM moderation_item').length;
    await assert.rejects(() => saveOrgProfile(YUI, { capability_desc_en: 'x' }), (e) => e.code === 'FORBIDDEN');
    assert.equal(query('SELECT content_id FROM moderation_item').length, count);
  });

  test('FR-002, BR-001 / US-1 Sc3: Approve copies the snapshot into organisation and organisation_member_layer; the profile shows the new text', async () => {
    const { decide } = await moderation();
    const { getProfile } = await partners();
    const { content_id: id } = await partnerSaves();
    const out = await decide(THU_HA, id, { decision: 'approved' });
    assert.equal(out.content_status, 'approved');
    assert.equal(liveName(), NEW_NAME);
    assert.equal(liveEn(), NEW_EN);
    assert.equal((await getProfile(YUI, 'mekong')).member.capability_desc_en, NEW_EN);
    const row = item(id);
    assert.equal(row.content_status, 'approved');
    assert.equal(row.decided_by, THU_HA.userId);
    assert.ok(row.decided_at, 'decided_at set');
  });

  test('BR-005 / FR-008 / US-1 Sc3 (D2): Approve writes exactly one content.approve audit record with the staff member, the item and the time', async () => {
    const { decide } = await moderation();
    const { content_id: id } = await partnerSaves();
    const out = await decide(THU_HA, id, { decision: 'approved' });
    const rows = auditOf(id);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].action, 'content.approve');
    assert.equal(rows[0].admin_id, THU_HA.userId);
    assert.ok(rows[0].logged_at);
    assert.equal(out.audit_log_id, rows[0].audit_log_id);
  });

  test('BR-005 / FR-008 (D2): Hide writes exactly one content.hide audit record', async () => {
    const { decide } = await moderation();
    await decide(THU_HA, PHOTO_ITEM, { decision: 'hidden', reason: REASON });
    const rows = auditOf(PHOTO_ITEM);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].action, 'content.hide');
    assert.equal(rows[0].admin_id, THU_HA.userId);
  });

  test('BR-005: the decision and its audit record are one transaction — a failing audit insert leaves the item pending and the profile unchanged', async () => {
    const { decide } = await moderation();
    const { content_id: id } = await partnerSaves();
    const name = liveName();
    getDb().exec("CREATE TEMP TRIGGER m10_audit_down BEFORE INSERT ON audit_log BEGIN SELECT RAISE(ABORT, 'audit unavailable'); END;");
    try {
      await assert.rejects(() => decide(THU_HA, id, { decision: 'approved' }));
    } finally {
      getDb().exec('DROP TRIGGER IF EXISTS m10_audit_down;');
    }
    assert.equal(item(id).content_status, 'pending');
    assert.equal(item(id).decided_by, null);
    assert.equal(liveName(), name, 'the snapshot was not copied');
    assert.equal(auditOf(id).length, 0);
  });

  test('BR-002 / US-1 Sc2: Hide without a reason, or with fewer than 10 characters, is refused and nothing changes', async () => {
    const { decide } = await moderation();
    for (const reason of [undefined, '', '   ', 'too short']) {
      await assert.rejects(() => decide(THU_HA, PHOTO_ITEM, { decision: 'hidden', reason }),
        (e) => e.code === 'VALIDATION_ERROR' && e.fields?.reason === 'moderation.error.reason', JSON.stringify(reason));
    }
    assert.equal(item(PHOTO_ITEM).content_status, 'pending');
    assert.equal(auditOf(PHOTO_ITEM).length, 0);
  });

  test('BR-002: Hide with a reason sets hidden with the reason, decided_by and decided_at, and keeps the snapshot', async () => {
    const { decide } = await moderation();
    const { content_id: id } = await partnerSaves();
    const snapshot = item(id).submitted_content;
    await decide(THU_HA, id, { decision: 'hidden', reason: `  ${REASON}  ` });
    const row = item(id);
    assert.equal(row.content_status, 'hidden');
    assert.equal(row.reason, REASON);
    assert.equal(row.decided_by, THU_HA.userId);
    assert.equal(row.submitted_content, snapshot, 'the submitted version is kept for the record');
    assert.notEqual(liveName(), NEW_NAME, 'nothing was published');
  });

  test('D4, BR-001: a pending location_image is not public; Approve sets it approved and the location page shows it', async () => {
    const { decide } = await moderation();
    assert.equal((await imageUrls()).includes(PHOTO_URL), false, 'pending photo not public');
    await decide(THU_HA, PHOTO_ITEM, { decision: 'approved' });
    assert.equal(getOne('SELECT status AS v FROM location_image WHERE image_url = ?', [PHOTO_URL]).v, 'approved');
    assert.equal((await imageUrls()).includes(PHOTO_URL), true);
  });

  test('D4, BR-001: Hide sets the photo hidden and it stays off the location page', async () => {
    const { decide } = await moderation();
    await decide(THU_HA, PHOTO_ITEM, { decision: 'hidden', reason: REASON });
    assert.equal(getOne('SELECT status AS v FROM location_image WHERE image_url = ?', [PHOTO_URL]).v, 'hidden');
    assert.equal((await imageUrls()).includes(PHOTO_URL), false);
  });

  test('FR-002: a decided item cannot be decided again (NOT_PENDING); an unknown item is NOT_FOUND', async () => {
    const { decide } = await moderation();
    await decide(THU_HA, PHOTO_ITEM, { decision: 'approved' });
    await assert.rejects(() => decide(THU_HA, PHOTO_ITEM, { decision: 'hidden', reason: REASON }), (e) => e.code === 'NOT_PENDING');
    assert.equal(auditOf(PHOTO_ITEM).length, 1, 'still one record');
    await assert.rejects(() => decide(THU_HA, '00000000-0000-4000-8000-000000000000', { decision: 'approved' }), (e) => e.code === 'NOT_FOUND');
  });

  test('FR-002: only vfda_staff or admin decide — a partner or a member is FORBIDDEN and nothing changes', async () => {
    const { decide } = await moderation();
    for (const session of [TUAN, YUI]) {
      await assert.rejects(() => decide(session, PHOTO_ITEM, { decision: 'approved' }), (e) => e.code === 'FORBIDDEN', session.role);
    }
    assert.equal(item(PHOTO_ITEM).content_status, 'pending');
    assert.equal(auditOf(PHOTO_ITEM).length, 0);
  });

  test('FR-001: the queue lists pending items only, oldest first, and filters by type', async () => {
    const { listQueue } = await moderation();
    const seed = query("SELECT content_id, content_type, submitted_at FROM moderation_item WHERE content_status = 'pending' ORDER BY submitted_at ASC");
    const all = await listQueue(THU_HA, {});
    assert.deepEqual(all.items.map(i => i.content_id), seed.map(r => r.content_id));
    assert.equal(all.pending, seed.length);
    const photos = await listQueue(THU_HA, { type: 'location_image' });
    assert.deepEqual(photos.items.map(i => i.content_id), seed.filter(r => r.content_type === 'location_image').map(r => r.content_id));
    await assert.rejects(() => listQueue(TUAN, {}), (e) => e.code === 'FORBIDDEN');
  });
});
