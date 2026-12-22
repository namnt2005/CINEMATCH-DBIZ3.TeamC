// The demand index answer shared by both data sources (specs/010-m10-backoffice T065, research R5).
// FR-003..FR-005, BR-003, Q1. The role check runs before any row is read.
import { M10Error, requireRole, STAFF_ROLES } from '../m10/errors.js';
import { periodOf } from './period.js';
import { demandIndex } from './index.js';

/** Checks the role and the period; returns the period or throws M10Error (FORBIDDEN, VALIDATION_ERROR). */
export function demandPeriod(session, { granularity, start } = {}, { today } = {}) {
  requireRole(session, STAFF_ROLES);
  const checked = periodOf(granularity, start, today ? { today } : undefined);
  if (!checked.ok) throw new M10Error('VALIDATION_ERROR', { period: checked.error });
  return checked.value;
}

/** The contract body { period, computed_at, indicators } from the rows; province names are added to I3. */
export function demandBody(rows, period, provinceNames = {}) {
  const { indicators } = demandIndex(rows, period);
  for (const i of indicators) {
    if (i.id === 'I3' && i.value) {
      i.value.provinces = i.value.provinces.map(p => ({ ...p, name: provinceNames[p.province_id] ?? null }));
    }
  }
  return { period, computed_at: new Date().toISOString(), indicators };
}

/** The scene types of a stored location_query.attributes value (JSON text or object). */
export function sceneTypes(attributes) {
  try {
    const value = typeof attributes === 'string' ? JSON.parse(attributes || '{}') : (attributes || {});
    return Array.isArray(value.scene_types) ? value.scene_types : [];
  } catch {
    return [];
  }
}
