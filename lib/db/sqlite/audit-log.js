// node:sqlite source of the SC-41 audit search (specs/010-m10-backoffice T048, research R9). FR-009, SR-413, SR-415.
// Admin only. The log is read-only here: append-only is enforced by trg_audit_log_append_only (BR-005).
import { query } from '../client.js';
import { M10Error, requireRole, ADMIN_ROLES } from '../../m10/errors.js';
import { validateAuditFilters, auditAnswer } from '../../audit/view.js';

/** Readable labels of the targets (SC-41 #14): locations, organisations, moderated content, rules, people. */
function targetLabels() {
  const out = {};
  for (const r of query('SELECT location_id AS id, name_en, name_vi FROM location')) out[r.id] = { en: r.name_en, vi: r.name_vi };
  for (const r of query('SELECT org_id AS id, org_name FROM organisation')) out[r.id] = { en: r.org_name, vi: r.org_name };
  for (const r of query('SELECT rule_id AS id, rule_code, revision FROM legal_rule')) out[r.id] = { en: `${r.rule_code} rev. ${r.revision}`, vi: `${r.rule_code} bản ${r.revision}` };
  for (const r of query(`SELECT m.content_id AS id, m.content_type, o.org_name, m.location_image_id FROM moderation_item m
    LEFT JOIN organisation o ON o.org_id = m.organisation_id`)) {
    const name = r.org_name || String(r.location_image_id || '').split('/').pop();
    out[r.id] = r.content_type === 'org_profile' ? { en: `Organisation profile · ${name}`, vi: `Hồ sơ tổ chức · ${name}` }
      : { en: `Location photo · ${name}`, vi: `Ảnh địa điểm · ${name}` };
  }
  for (const r of query(`SELECT v.request_id AS id, o.org_name FROM verification_request v JOIN organisation o ON o.org_id = v.org_id`)) {
    out[r.id] = { en: r.org_name, vi: r.org_name };
  }
  for (const r of query('SELECT user_id AS id, full_name FROM profile')) if (!out[r.id]) out[r.id] = { en: r.full_name, vi: r.full_name };
  for (const r of query('SELECT report_id AS id, period_start FROM quarterly_report')) {
    const q = `Q${Math.floor(Number(r.period_start.slice(5, 7)) / 3) + 1} ${r.period_start.slice(0, 4)}`;
    out[r.id] = { en: `Quarterly report ${q}`, vi: `Báo cáo quý ${q}` };
  }
  return out;
}

export function searchAudit(session, filters = {}) {
  requireRole(session, ADMIN_ROLES);
  const checked = validateAuditFilters(filters);
  if (!checked.ok) throw new M10Error('VALIDATION_ERROR', checked.errors);
  const rows = query('SELECT audit_log_id, action, admin_id, target_id, logged_at FROM audit_log');
  const accounts = Object.fromEntries(query(`SELECT u.user_id, u.role, u.account_status, u.email, p.full_name
    FROM user_account u LEFT JOIN profile p ON p.user_id = u.user_id`).map(a => [a.user_id,
    { name: a.full_name ?? null, role: a.role, account_status: a.account_status, email: a.email }]));
  const staffIds = Object.entries(accounts).filter(([, a]) => ['vfda_staff', 'vfda_legal', 'admin'].includes(a.role)).map(([id]) => id);
  return auditAnswer(rows, accounts, checked.value, { staffIds, labels: targetLabels() });
}
