// Supabase source of the SC-41 audit search (specs/010-m10-backoffice T048, research R9). FR-009, SR-413, SR-415.
// The log is read as the user: Row Level Security lets only admin select audit_log (rls_audit_log_select_admin), so the
// secret-key client never reads it. Names and roles of the people are read by the System actor after the role check.
// The whole log is read and filtered by the shared auditAnswer: the MVP log holds a few hundred rows per quarter.
import { userDb, systemDb, rows } from './util.js';
import { M10Error, requireRole, ADMIN_ROLES } from '../../m10/errors.js';
import { validateAuditFilters, auditAnswer } from '../../audit/view.js';

export async function searchAudit(session, filters = {}) {
  requireRole(session, ADMIN_ROLES);
  const checked = validateAuditFilters(filters);
  if (!checked.ok) throw new M10Error('VALIDATION_ERROR', checked.errors);
  const db = await userDb();
  const log = rows(await db.from('audit_log').select('audit_log_id, action, admin_id, target_id, logged_at').order('logged_at', { ascending: false })) || [];
  const system = await systemDb();
  const users = rows(await system.from('user_account').select('user_id, role, account_status, email')) || [];
  const ids = users.map(u => u.user_id);
  const profiles = ids.length ? rows(await system.from('profile').select('user_id, full_name').in('user_id', ids)) || [] : [];
  const name = Object.fromEntries(profiles.map(p => [p.user_id, p.full_name]));
  const accounts = Object.fromEntries(users.map(u => [u.user_id, { name: name[u.user_id] ?? null, role: u.role, account_status: u.account_status, email: u.email }]));
  const staffIds = users.filter(u => ['vfda_staff', 'vfda_legal', 'admin'].includes(u.role)).map(u => u.user_id);
  const targets = [...new Set(log.map(r => r.target_id).filter(Boolean))];
  const labels = {};
  if (targets.length) {
    for (const r of rows(await system.from('location').select('location_id, name_en, name_vi').in('location_id', targets)) || []) labels[r.location_id] = { en: r.name_en, vi: r.name_vi };
    for (const r of rows(await system.from('organisation').select('org_id, org_name').in('org_id', targets)) || []) labels[r.org_id] = { en: r.org_name, vi: r.org_name };
    for (const r of rows(await system.from('legal_rule').select('rule_id, rule_code, revision').in('rule_id', targets)) || []) {
      labels[r.rule_id] = { en: `${r.rule_code} rev. ${r.revision}`, vi: `${r.rule_code} bản ${r.revision}` };
    }
    const requests = rows(await system.from('verification_request').select('request_id, org_id').in('request_id', targets)) || [];
    const reqOrgs = requests.length ? rows(await system.from('organisation').select('org_id, org_name').in('org_id', requests.map(r => r.org_id))) || [] : [];
    for (const r of requests) { const o = reqOrgs.find(x => x.org_id === r.org_id); if (o) labels[r.request_id] = { en: o.org_name, vi: o.org_name }; }
    for (const r of rows(await system.from('quarterly_report').select('report_id, period_start').in('report_id', targets)) || []) {
      const q = `Q${Math.floor(Number(String(r.period_start).slice(5, 7)) / 3) + 1} ${String(r.period_start).slice(0, 4)}`;
      labels[r.report_id] = { en: `Quarterly report ${q}`, vi: `Báo cáo quý ${q}` };
    }
    for (const p of profiles) if (targets.includes(p.user_id) && !labels[p.user_id]) labels[p.user_id] = { en: p.full_name, vi: p.full_name };
  }
  return auditAnswer(log, accounts, checked.value, { staffIds, labels });
}
