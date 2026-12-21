// Supabase source of M10 moderation (specs/010-m10-backoffice T030). The queue and the item are read as the user, so
// Row Level Security decides (moderation_item: vfda_staff, admin through has_role); names of the targets and authors are
// read by the System actor after the role check. The decision runs app_decide_moderation, whose trigger writes the
// audit record in the same transaction (D2, BR-005).
import { userDb, systemDb, rows } from './util.js';
import { ModerationError, moderationData } from '../../moderation/errors.js';
import { validateDecision, validateQueueType } from '../../moderation/input.js';
import { queueAnswer, itemAnswer, liveProfile, isStaffSession } from '../../moderation/shape.js';

function requireStaff(session) {
  if (!session?.isAuthenticated) throw new ModerationError('UNAUTHENTICATED');
  if (!isStaffSession(session)) throw new ModerationError('FORBIDDEN');
}

const fileOf = (url) => String(url || '').split('/').pop();

/** Names of the targets and the authors of these rows, read by the System actor. */
async function namer(list) {
  const system = await systemDb();
  const orgIds = [...new Set(list.map(r => r.organisation_id).filter(Boolean))];
  const urls = [...new Set(list.map(r => r.location_image_id).filter(Boolean))];
  const authors = [...new Set(list.map(r => r.submitted_by).filter(Boolean))];
  const orgs = orgIds.length ? rows(await system.from('organisation').select('org_id, org_name, slug').in('org_id', orgIds)) || [] : [];
  const images = urls.length ? rows(await system.from('location_image').select('image_url, location_id').in('image_url', urls)) || [] : [];
  const locIds = [...new Set(images.map(i => i.location_id))];
  const locs = locIds.length ? rows(await system.from('location').select('location_id, name_vi, name_en').in('location_id', locIds)) || [] : [];
  const people = authors.length ? rows(await system.from('profile').select('user_id, full_name').in('user_id', authors)) || [] : [];
  const orgName = Object.fromEntries(orgs.map(o => [o.org_id, o.org_name]));
  const orgSlug = Object.fromEntries(orgs.map(o => [o.org_id, o.slug ?? null]));
  const locOf = Object.fromEntries(images.map(i => [i.image_url, locs.find(l => l.location_id === i.location_id) || null]));
  const person = Object.fromEntries(people.map(p => [p.user_id, p.full_name]));
  return (row) => {
    if (row.content_type === 'location_image') {
      const loc = locOf[row.location_image_id];
      const file = fileOf(row.location_image_id);
      return { target_name: loc ? `${loc.name_en} · ${file}` : file, target_name_vi: loc ? `${loc.name_vi} · ${file}` : file,
        organisation_slug: null, submitted_by_name: person[row.submitted_by] ?? null };
    }
    const name = orgName[row.organisation_id] ?? null;
    return { target_name: name, target_name_vi: name, organisation_slug: orgSlug[row.organisation_id] ?? null, submitted_by_name: person[row.submitted_by] ?? null };
  };
}

export async function listQueue(session, { type } = {}) {
  requireStaff(session);
  const filter = validateQueueType(type);
  if (!filter.ok) throw new ModerationError('VALIDATION_ERROR', { type: filter.error });
  const db = await userDb();
  const pending = rows(await db.from('moderation_item').select('*').eq('content_status', 'pending').order('submitted_at', { ascending: true })) || [];
  const decided = (rows(await db.from('moderation_item').select('content_id, organisation_id, content_status, decided_at')) || [])
    .filter(r => r.content_status !== 'pending');
  return queueAnswer([...pending, ...decided], { type: filter.value, names: await namer(pending) });
}

export async function getItem(session, contentId) {
  requireStaff(session);
  const db = await userDb();
  const row = rows(await db.from('moderation_item').select('*').eq('content_id', contentId).maybeSingle());
  if (!row) throw new ModerationError('NOT_FOUND');
  const all = rows(await db.from('moderation_item').select('content_id, organisation_id, content_status, decided_at')) || [];
  const system = await systemDb();
  let live = null;
  let image = null;
  if (row.content_type === 'org_profile') {
    const org = rows(await system.from('organisation').select('*').eq('org_id', row.organisation_id).maybeSingle());
    const member = rows(await system.from('organisation_member_layer').select('*').eq('org_id', row.organisation_id).maybeSingle());
    live = liveProfile(org, member);
  } else if (row.content_type === 'location_image') {
    const img = rows(await system.from('location_image').select('*').eq('image_url', row.location_image_id).maybeSingle());
    const loc = img ? rows(await system.from('location').select('slug, name_vi, name_en').eq('location_id', img.location_id).maybeSingle()) : null;
    image = { url: row.location_image_id, image_source: img?.image_source ?? null, usage_right: img?.usage_right ?? null, status: img?.status ?? null,
      location_name_en: loc?.name_en ?? null, location_name_vi: loc?.name_vi ?? null, location_slug: loc?.slug ?? null };
  }
  return itemAnswer(row, { all, names: await namer([row]), live, image });
}

/** FR-002, BR-002: the input is checked here first, so a refused hide never reaches the database. */
export async function decide(session, contentId, body = {}) {
  requireStaff(session);
  const check = validateDecision(body);
  if (!check.ok) throw new ModerationError('VALIDATION_ERROR', check.errors);
  const { decision, reason } = check.value;
  const db = await userDb();
  const out = moderationData(await db.rpc('app_decide_moderation', { p_content_id: contentId, p_decision: decision, p_reason: reason }));
  return { content_id: out?.content_id ?? contentId, content_status: out?.content_status ?? decision, audit_log_id: out?.audit_log_id ?? null };
}
