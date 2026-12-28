// Pure helpers of SC-14 #12 (tray), SC-16 #13 and SC-17 (specs/011-m3-compare research R1, R4; FR-016, FR-017).
import { reasonText } from '../labels.js';

/**
 * The SC-17 address: /locations/compare?ids=a,b&… with the SC-14 query (scene_types, crew_size, shoot_month)
 * and project= when the page was opened from a project (R1, X-05).
 */
export function compareHref(slugs = [], query = {}, projectId = null) {
  const params = new URLSearchParams();
  if (slugs.length) params.set('ids', slugs.join(','));
  if (Array.isArray(query.scene_types) && query.scene_types.length) params.set('scene_types', query.scene_types.join(','));
  if (query.crew_size) params.set('crew_size', query.crew_size);
  if (query.shoot_month) params.set('shoot_month', String(query.shoot_month));
  if (projectId) params.set('project', projectId);
  const qs = params.toString().replace(/%2C/g, ',');
  return `/locations/compare${qs ? `?${qs}` : ''}`;
}

/** Back to SC-14 with the same query (SC-17 *+ Add location* and the empty state). */
export function searchHref(query = {}, projectId = null) {
  return compareHref([], query, projectId).replace('/locations/compare', '/locations');
}

// SC-17 #7 and #9: the three states keep a symbol and a word, readable in black and white
export const STATE_SYMBOL = Object.freeze({ meets: '✓', caution: '△', to_verify: '' });

/** The short note of a cell in the user's language (scene types, crew and permit level translated). */
export function noteText(t, note) {
  if (!note) return '';
  const vars = { ...(note.vars || {}) };
  if (vars.level) vars.level = t(`detail.permit.${vars.level}`);
  return reasonText(t, { key: note.key, vars });
}

/** Row 8 (Q4, decisions 1–2): an index with one decimal, or why there is none. */
export function readinessText(t, cell, locale = 'en') {
  if (!cell || cell.index === null || cell.index === undefined) {
    return { value: '—', note: cell?.reason === 'sign_in' ? t('compare.readiness.sign_in') : t('compare.readiness.not_enough') };
  }
  const value = new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(cell.index);
  return { value, note: cell.small_sample ? t('compare.readiness.small_sample') : '' };
}
