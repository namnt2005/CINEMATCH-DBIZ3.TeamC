// Display labels shared by the M3 screens (SC-14, SC-15, SC-16, SC-35), from the dictionary (FR-006).

export const sceneLabel = (t, type) => t(`scene.${type}`);
export const availabilityText = (t, value) => (value ? t(`availability.${value}`) : '');

/** SC-14 "Why it matches": the engine's reason codes (lib/scoring/engine.js) in the user's language. */
export function reasonText(t, { key, vars = {} }) {
  const values = { ...vars };
  if (Array.isArray(vars.types)) values.types = vars.types.map(type => sceneLabel(t, type)).join(', ');
  if (vars.crew) values.crew = t(`crew.${vars.crew}`);
  return t(key, values);
}

/**
 * Live fix 1 (29/12/2026): the SC-14 score needs something to match against — a scene description (its scene types)
 * or a criterion in the URL (crew size, shooting month, province, region). The name search (q) only narrows the list.
 */
export function hasMatchCriteria(filters = {}) {
  return Boolean(
    (Array.isArray(filters.scene_types) && filters.scene_types.length) ||
    filters.crew_size || filters.shoot_month ||
    (Array.isArray(filters.provinces) && filters.provinces.length) || filters.region
  );
}

/** "x% match" on an SC-14 card, or null (no "%") when the URL has no criterion yet. */
export const scoreText = (t, filters, score) =>
  hasMatchCriteria(filters) && score !== null && score !== undefined ? t('search.score', { score }) : null;

/** The small credit line under a photo: "Ảnh: <usage_right>" as written (licence + author, CC BY / BY-SA; live fix 4). */
export const photoCredit = (t, usageRight) =>
  usageRight && String(usageRight).trim() ? t('photo.credit', { credit: String(usageRight).trim() }) : null;
