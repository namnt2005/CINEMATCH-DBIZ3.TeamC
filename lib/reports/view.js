// What SC-40 shows for a quarterly report (specs/010-m10-backoffice T081, data-model §3, research R6–R7).
// FR-006, FR-007, BR-004. The status is derived from the row, never stored.
const filled = (text) => typeof text === 'string' && text.trim().length > 0;

/** 'none' | 'drafted' | 'reread' | 'exported' */
export function reportStatus(report) {
  if (!report) return 'none';
  if (report.exported_at) return 'exported';
  if (report.reread_by) return 'reread';
  if (filled(report.narrative_vi) || filled(report.narrative_en)) return 'drafted';
  return 'none';
}

/** SC-40 #4: Figures → Commentary → Reread → Export. */
export function reportSteps(report) {
  const status = reportStatus(report);
  const order = ['none', 'drafted', 'reread', 'exported'];
  const at = order.indexOf(status);
  return [
    { key: 'figures', done: Boolean(report) },
    { key: 'commentary', done: at >= 1 },
    { key: 'reread', done: at >= 2 },
    { key: 'export', done: at >= 3 }
  ];
}

/** SC-40 #12–#13: why the export is closed, each reason once; empty when it is open (BR-004, OQ 14, R7). */
export function exportBlockers(report, unreferenced = []) {
  const out = [];
  if (!report?.reread_by) out.push('REREAD_REQUIRED');
  if (!filled(report?.narrative_vi) || !filled(report?.narrative_en)) out.push('reports.error.narrative_missing');
  if ((unreferenced || []).length > 0) out.push('reports.error.references');
  return out;
}
