// node:sqlite source of the quarterly report (specs/010-m10-backoffice T086, research R6–R8).
// FR-006, FR-007, BR-004, BR-005, D2, OQ 6, OQ 14. The reread record comes from the SQLite trigger
// trg_quarterly_report_reread_audit; the export record is written with writeAudit in the export's own transaction.
import { randomUUID } from 'node:crypto';
import { getOne, query, withTransaction } from '../client.js';
import { writeAudit, nowInVietnam } from '../audit.js';
import { M10Error, requireRole, STAFF_ROLES } from '../../m10/errors.js';
import { getDemand } from './demand.js';
import { draftCommentary } from '../../reports/commentary.js';
import { renderReportPdf } from '../../reports/report-pdf.js';
import { storeReport, signedReportUrl } from '../../storage/vfda-reports.js';
import { quarterOfStart, checkNarratives, reportAnswer, assertExportable, assertHasData, normaliseIndex } from '../../reports/shape.js';

const rowOf = (id) => getOne('SELECT * FROM quarterly_report WHERE report_id = ?', [id]);
function existing(id) {
  const row = rowOf(id);
  if (!row) throw new M10Error('NOT_FOUND');
  return row;
}
function answer(row) {
  if (!row.reread_by) return reportAnswer(row);
  const name = getOne('SELECT full_name FROM profile WHERE user_id = ?', [row.reread_by])?.full_name ?? null;
  const at = getOne("SELECT logged_at FROM audit_log WHERE target_id = ? AND action = 'report.reread' ORDER BY logged_at DESC LIMIT 1", [row.report_id])?.logged_at ?? null;
  return reportAnswer(row, { rereadName: name, rereadAt: at });
}
function actor(session) {
  if (!session.userId) throw new M10Error('UNAUTHENTICATED');   // offline mock admin has no user id (Entry 24 point 6)
  return session.userId;
}

/** GET ?start= — the report of a quarter, or { exists: false }. */
export async function findReport(session, { start } = {}) {
  requireRole(session, STAFF_ROLES);
  const period = quarterOfStart(start);
  const row = getOne('SELECT * FROM quarterly_report WHERE period_start = ? AND period_end = ?', [period.start, period.end]);
  return row ? answer(row) : { exists: false };
}

export async function getReport(session, id) {
  requireRole(session, STAFF_ROLES);
  return answer(existing(id));
}

/** Creates the quarter's report with its frozen index, or returns the existing one (R6). */
export async function createReport(session, { start } = {}) {
  requireRole(session, STAFF_ROLES);
  const period = quarterOfStart(start);
  const found = getOne('SELECT * FROM quarterly_report WHERE period_start = ? AND period_end = ?', [period.start, period.end]);
  if (found) return { ...answer(found), created: false };
  const { indicators } = await getDemand(session, { granularity: 'quarter', start: period.start });
  assertHasData(indicators);
  const id = randomUUID();
  query("INSERT INTO quarterly_report (report_id, period_start, period_end, demand_index, narrative_vi, narrative_en) VALUES (?, ?, ?, ?, '', '')",
    [id, period.start, period.end, JSON.stringify(indicators)]);
  return { ...answer(rowOf(id)), created: true };
}

/** Saves the narratives; a change clears the reread (OQ 6) and, on an exported report, the export time. */
export async function saveReport(session, id, body = {}) {
  requireRole(session, STAFF_ROLES);
  checkNarratives(body);
  const row = existing(id);
  const vi = body.narrative_vi ?? row.narrative_vi;
  const en = body.narrative_en ?? row.narrative_en;
  if (vi !== row.narrative_vi || en !== row.narrative_en) {
    query('UPDATE quarterly_report SET narrative_vi = ?, narrative_en = ?, reread_by = NULL, exported_at = NULL WHERE report_id = ?', [vi, en, id]);
  }
  return answer(rowOf(id));
}

/** Draft commentary: the model's (or the mock's) narratives are saved; with no draft nothing changes (R7). */
export async function draftReport(session, id, { env = process.env, client } = {}) {
  requireRole(session, STAFF_ROLES);
  const row = existing(id);
  const report = reportAnswer(row);
  const out = await draftCommentary({ period: report.period, indicators: report.indicators }, { env, client });
  if (out.method === 'none') return { ...out, narrative_vi: row.narrative_vi, narrative_en: row.narrative_en, unreferenced: report.unreferenced };
  await saveReport(session, id, { narrative_vi: out.narrative_vi, narrative_en: out.narrative_en });
  return out;
}

/** *I have reread this report*: reread_by = me; the trigger writes report.reread. */
export async function markReread(session, id) {
  requireRole(session, STAFF_ROLES);
  const me = actor(session);
  const row = existing(id);
  // Already reread (by anyone): kept as it is; an edit clears it first (OQ 6)
  if (!row.reread_by) query('UPDATE quarterly_report SET reread_by = ? WHERE report_id = ?', [me, id]);
  return answer(rowOf(id));
}

/** Export: checks the gate, renders and stores the PDF, then sets the row and writes report.export in one transaction. */
export async function exportReport(session, id) {
  requireRole(session, STAFF_ROLES);
  const me = actor(session);
  const row = existing(id);
  const report = assertExportable(row);
  const exportedAt = nowInVietnam();
  const bytes = await renderReportPdf({ period: report.period, indicators: normaliseIndex(row.demand_index), narrative_vi: row.narrative_vi,
    narrative_en: row.narrative_en, reread_by_name: report.reread_by_name, reread_at: report.reread_at, exported_at: exportedAt });
  const { path } = await storeReport(id, bytes);
  withTransaction((db) => {
    db.prepare('UPDATE quarterly_report SET report_pdf_url = ?, exported_at = ? WHERE report_id = ?').run(path, exportedAt, id);
    writeAudit(db, { action: 'report.export', adminId: me, targetId: id });
  });
  const link = await signedReportUrl(path);
  return { url: link.url, expires_in: link.expires_in, file_name: report.file_name, exported_at: exportedAt };
}
