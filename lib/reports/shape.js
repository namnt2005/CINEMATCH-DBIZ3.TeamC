// Shared rules of the quarterly report for both data sources (specs/010-m10-backoffice T086, research R6–R8).
// FR-006, FR-007, BR-004, OQ 6, OQ 14.
import { M10Error } from '../m10/errors.js';
import { periodOf } from '../demand/period.js';
import { reportStatus, exportBlockers } from './view.js';
import { unreferencedOf } from './commentary.js';
import { reportFileName } from './report-pdf.js';

export const NARRATIVE_MAX = 8000;

/** A quarter start (YYYY-MM-01 of Jan, Apr, Jul or Oct) that has begun, or VALIDATION_ERROR fields.period. */
export function quarterOfStart(start) {
  const checked = periodOf('quarter', start);
  if (!checked.ok) throw new M10Error('VALIDATION_ERROR', { period: 'reports.error.period' });
  return checked.value;
}

/**
 * The frozen index in the contract shape. Reports written before the contract (the seed's Q3 2026 report stores
 * [{ indicator: 1, value, sample_size, note }]) are read as status 'legacy' with their single stored value.
 */
export function normaliseIndex(stored) {
  let list = stored;
  if (typeof stored === 'string') { try { list = JSON.parse(stored); } catch { list = []; } }
  if (!Array.isArray(list)) return [];
  return list.map((i) => {
    if (typeof i?.id === 'string') return i;
    const id = `I${i?.indicator}`;
    if (i?.value === null || i?.value === undefined) {
      return { id, status: ['I4', 'I6'].includes(id) ? 'post_launch' : 'not_enough_data', sample_size: Number(i?.sample_size) || 0, value: null };
    }
    return { id, status: 'legacy', sample_size: Number(i.sample_size) || 0, value: null, legacy_value: i.value };
  });
}

/** Saved narratives: each at most 8,000 characters (data-model §2). */
export function checkNarratives(body = {}) {
  const fields = {};
  for (const key of ['narrative_vi', 'narrative_en']) {
    const v = body[key];
    if (v === undefined) continue;
    if (typeof v !== 'string' || v.length > NARRATIVE_MAX) fields[key] = 'reports.error.narrative';
  }
  if (Object.keys(fields).length) throw new M10Error('VALIDATION_ERROR', fields);
}

/** The report as the API answers it. */
export function reportAnswer(row, { rereadName = null, rereadAt = null } = {}) {
  const indicators = normaliseIndex(row.demand_index);
  const index = { period: { granularity: 'quarter', start: String(row.period_start).slice(0, 10), end: String(row.period_end).slice(0, 10) }, indicators };
  const unreferenced = unreferencedOf(row, index);
  return {
    exists: true,
    report_id: row.report_id,
    period: index.period,
    status: reportStatus(row),
    indicators,
    narrative_vi: row.narrative_vi ?? '',
    narrative_en: row.narrative_en ?? '',
    reread_by: row.reread_by ?? null,
    reread_by_name: row.reread_by ? rereadName : null,
    reread_at: row.reread_by ? rereadAt : null,
    exported_at: row.exported_at ?? null,
    has_file: Boolean(row.report_pdf_url),
    file_name: reportFileName(index.period),
    unreferenced,
    blockers: exportBlockers(row, unreferenced)
  };
}

/** Throws the first export blocker as the API expects it (BR-004, OQ 14, R7). */
export function assertExportable(row) {
  const answer = reportAnswer(row);
  if (!row.reread_by) throw new M10Error('REREAD_REQUIRED');
  const missing = {};
  for (const key of ['narrative_vi', 'narrative_en']) if (!String(row[key] ?? '').trim()) missing[key] = 'reports.error.narrative_missing';
  if (Object.keys(missing).length) throw new M10Error('VALIDATION_ERROR', missing);
  if (answer.unreferenced.length) throw new M10Error('VALIDATION_ERROR', { references: 'reports.error.references' }, { unreferenced: answer.unreferenced });
  return answer;
}

/** NO_DATA when no indicator has a figure to show (edge case). */
export function assertHasData(indicators) {
  if (!indicators.some(i => i.status === 'ok')) throw new M10Error('NO_DATA');
}
