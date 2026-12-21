// M10 decision D1 (specs/010-m10-backoffice, T025): the submitted version of an organisation profile.
// BR-001: the public and member-layer fields wait in moderation_item.submitted_content until VFDA staff approve them;
// the private layer is never public and is saved at once.

export const ORGANISATION_FIELDS = ['org_name', 'legal_form', 'founded_year', 'hq_province', 'service_groups', 'provinces'];
export const MEMBER_LAYER_FIELDS = ['capability_desc_vi', 'capability_desc_en', 'portfolio', 'working_languages'];
export const PUBLIC_FIELDS = [...ORGANISATION_FIELDS, ...MEMBER_LAYER_FIELDS];
export const PRIVATE_FIELDS = ['rate_card', 'past_clients', 'direct_contact'];

const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

/** Splits a partner save: the fields to moderate (only those sent) and the private fields to save at once. */
export function splitProfile(value = {}) {
  const snapshot = {};
  const privateFields = {};
  for (const field of PUBLIC_FIELDS) if (has(value, field)) snapshot[field] = value[field];
  for (const field of PRIVATE_FIELDS) if (has(value, field)) privateFields[field] = value[field];
  return { snapshot, privateFields };
}

/** Alias kept for the name used in tasks.md (profileSnapshot(body)). */
export function profileSnapshot(value = {}) {
  return splitProfile(value).snapshot;
}

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** SC-38 #7–#8: one row per submitted field, with the public and the submitted value side by side. */
export function changedFields(live = {}, submitted = {}) {
  const rows = [];
  for (const field of PUBLIC_FIELDS) {
    if (!submitted || !has(submitted, field)) continue;
    const public_value = live?.[field] ?? null;
    const submitted_value = submitted[field];
    rows.push({ field, public_value, submitted_value, changed: !same(public_value, submitted_value) });
  }
  return rows;
}

/** Maps a snapshot onto the columns of organisation and organisation_member_layer (only the fields present). */
export function applySnapshot(snap = {}) {
  const organisation = {};
  const organisation_member_layer = {};
  for (const field of ORGANISATION_FIELDS) if (has(snap, field)) organisation[field] = snap[field];
  for (const field of MEMBER_LAYER_FIELDS) if (has(snap, field)) organisation_member_layer[field] = snap[field];
  return { organisation, organisation_member_layer };
}
