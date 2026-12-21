// Supabase source of the quarterly report (specs/010-m10-backoffice T086, research R6–R8, R11).
// FR-006, FR-007, BR-004, BR-005, D2. The report is read as the user (staff select policy); every write goes through
// the SECURITY DEFINER functions of 20261112000100_m10_backoffice.sql, whose trigger writes report.reread and
// report.export in the same transaction. Names and the reread time are read by the System actor after the role check.
import { randomUUID } from 'node:crypto';
import { userDb, systemDb, rows } from './util.js';
import { M10Error, requireRole, STAFF_ROLES } from '../../m10/errors.js';
import { getDemand } from './demand.js';
import { draftCommentary } from '../../reports/commentary.js';
import { renderReportPdf } from '../../reports/report-pdf.js';
import { storeReport, signedReportUrl } from '../../storage/vfda-reports.js';
import { quarterOfStart, checkNarratives, reportAnswer, assertExportable, assertHasData, normaliseIndex } from '../../reports/shape.js';

const CODES = ['FORBIDDEN', 'NOT_FOUND', 'REREAD_REQUIRED', 'VALIDATION_ERROR', 'CONFLICT'];
async function rpc(name, args) {
  const db = await userDb();
  const { data, error } = await db.rpc(name, args);
  if (error) {
    const code = CODES.find(c => String(error.message || '').includes(c));
    if (code === 'CONFLICT') return null;
    throw code ? new M10Error(code) : Object.assign(new Error(error.message), { code: error.code });
  }
  return data;
}
async function rowOf(id) {
  const db = await userDb();
  return rows(await db.from('quarterly_report').select('*').eq('report_id', id).maybeSingle());
}
async function existing(id) {
  const row = await rowOf(id);
  if (!row) throw new M10Error('NOT_FOUND');
  return row;
}
async function answer(row) {
  if (!row.reread_by) return reportAnswer(row);
  const system = await systemDb();
  const profile = rows(await system.from('profile').select('full_name').eq('user_id', row.reread_by).maybeSingle());
  const audit = rows(await system.from('audit_log').select('logged_at').eq('target_id', row.report_id).eq('action', 'report.reread')
    .order('logged_at', { ascending: false }).limit(1)) || [];
  return reportAnswer(row, { rereadName: profile?.full_name ?? null, rereadAt: audit[0]?.logged_at ?? null });
}
async function byPeriod(period) {
  const db = await userDb();
  const list = rows(await db.from('quarterly_report').select('*').eq('period_start', period.start).eq('period_end', period.end)) || [];
  return list[0] ?? null;
}

export async function findReport(session, { start } = {}) {
  requireRole(session, STAFF_ROLES);
  const row = await byPeriod(quarterOfStart(start));
  return row ? answer(row) : { exists: false };
}

export async function getReport(session, id) {
  requireRole(session, STAFF_ROLES);
  return answer(await existing(id));
}

export async function createReport(session, { start } = {}) {
  requireRole(session, STAFF_ROLES);
  const period = quarterOfStart(start);
  const found = await byPeriod(period);
  if (found) return { ...(await answer(found)), created: false };
  const { indicators } = await getDemand(session, { granularity: 'quarter', start: period.start });
  assertHasData(indicators);
  const id = randomUUID();
  const made = await rpc('app_save_quarterly_report', { p_report_id: id, p_period_start: period.start, p_period_end: period.end,
    p_demand_index: indicators, p_narrative_vi: '', p_narrative_en: '' });
  if (!made) return { ...(await answer(await byPeriod(period))), created: false };   // created meanwhile by someone else
  return { ...(await answer(await existing(id))), created: true };
}

export async function saveReport(session, id, body = {}) {
  requireRole(session, STAFF_ROLES);
  checkNarratives(body);
  await existing(id);
  await rpc('app_save_quarterly_report', { p_report_id: id, p_period_start: null, p_period_end: null, p_demand_index: null,
    p_narrative_vi: body.narrative_vi ?? null, p_narrative_en: body.narrative_en ?? null });
  return answer(await existing(id));
}

export async function draftReport(session, id, { env = process.env, client } = {}) {
  requireRole(session, STAFF_ROLES);
  const row = await existing(id);
  const report = reportAnswer(row);
  const out = await draftCommentary({ period: report.period, indicators: report.indicators }, { env, client });
  if (out.method === 'none') return { ...out, narrative_vi: row.narrative_vi, narrative_en: row.narrative_en, unreferenced: report.unreferenced };
  await saveReport(session, id, { narrative_vi: out.narrative_vi, narrative_en: out.narrative_en });
  return out;
}

export async function markReread(session, id) {
  requireRole(session, STAFF_ROLES);
  const row = await existing(id);
  if (!row.reread_by) await rpc('app_mark_report_reread', { p_report_id: id });
  return answer(await existing(id));
}

export async function exportReport(session, id) {
  requireRole(session, STAFF_ROLES);
  const row = await existing(id);
  const report = assertExportable(row);
  const named = await answer(row);
  const rendered = await renderReportPdf({ period: report.period, indicators: normaliseIndex(row.demand_index), narrative_vi: row.narrative_vi,
    narrative_en: row.narrative_en, reread_by_name: named.reread_by_name, reread_at: named.reread_at, exported_at: new Date().toISOString() });
  const { path } = await storeReport(id, rendered);
  const out = await rpc('app_export_report', { p_report_id: id, p_pdf_path: path });
  const link = await signedReportUrl(path);
  return { url: link.url, expires_in: link.expires_in, file_name: report.file_name, exported_at: out?.exported_at ?? new Date().toISOString() };
}
