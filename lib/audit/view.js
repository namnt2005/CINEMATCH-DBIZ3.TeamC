// SC-41 audit log helpers (specs/010-m10-backoffice T047, research R9, data-model §5). FR-009, SR-413, SR-415.
// Pure functions shared by both data sources, the route and the screen.
import { UUID_RE } from '../moderation/errors.js';

export const PAGE_SIZE = 50;
export const ACTION_MAX = 60;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar day written YYYY-MM-DD. */
export function isIsoDate(value) {
  const m = DATE_RE.exec(String(value ?? ''));
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
}

/** Today as YYYY-MM-DD in Vietnam time (UTC+7). */
export function todayInVietnam(now = new Date()) {
  return new Date(now.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
}

const blank = (v) => v === undefined || v === null || String(v).trim() === '';

/**
 * Checks the four typed filters and the page (FR-009, data-model §5).
 * @returns {{ ok: boolean, errors: Record<string, string>, value: { admin_id: string|null, action: string|null, from: string|null, to: string|null, page: number } }}
 */
export function validateAuditFilters(input = {}, { today = todayInVietnam() } = {}) {
  const errors = {};
  const adminId = blank(input.admin_id) ? null : String(input.admin_id).trim();
  if (adminId && !UUID_RE.test(adminId)) errors.admin_id = 'audit.error.person';
  const action = blank(input.action) ? null : String(input.action).trim();
  if (action && action.length > ACTION_MAX) errors.action = 'audit.error.action';
  const from = blank(input.from) ? null : String(input.from).trim();
  const to = blank(input.to) ? null : String(input.to).trim();
  if ((from && !isIsoDate(from)) || (to && !isIsoDate(to)) || (from && to && from > to) || (to && to > today)) errors.dates = 'audit.error.dates';
  let page = 1;
  if (!blank(input.page)) {
    const n = Number(input.page);
    if (Number.isInteger(n) && n >= 1) page = n;
    else errors.page = 'audit.error.page';
  }
  return { ok: Object.keys(errors).length === 0, errors, value: { admin_id: adminId, action, from, to, page } };
}

const LINKS = [
  [/^content\./, '/admin/moderation'],
  [/^location\./, '/admin/locations'],
  [/^(org|organisation)\./, '/admin/verification'],
  [/^notice\./, '/admin/notices'],
  [/^rule\./, '/admin/legal-rules']
];

/** The screen that owns the target of a record (SC-41 #14), or null for plain text. */
export function targetHref(action, _targetId) {
  const hit = LINKS.find(([re]) => re.test(String(action || '')));
  return hit ? hit[1] : null;
}

/** SR-415: a deactivated account, or an anonymised e-mail, is shown as Former member. */
export function isFormerMember(account) {
  if (!account) return false;
  return account.account_status === 'deactivated' || /@anonymised\.example$/i.test(String(account.email || ''));
}

/** Vietnam-time bounds of the filter days as instants, for comparing logged_at. */
export function dayBounds({ from, to }) {
  return {
    fromMs: from ? Date.parse(`${from}T00:00:00+07:00`) : null,
    toMs: to ? Date.parse(`${to}T23:59:59.999+07:00`) : null
  };
}

/**
 * Filters, orders (newest first) and pages the rows, and builds the answer of GET /api/admin/audit.
 * @param {{ audit_log_id, action, admin_id, target_id, logged_at }[]} rows every audit row
 * @param {Record<string, { name: string|null, role: string|null, account_status?: string, email?: string }>} accounts by user id
 * @param {{ admin_id, action, from, to, page }} filters validated filters
 * @param {{ staffIds?: string[], labels?: Record<string, { en: string, vi: string }> }} options ids of the vfda_staff,
 *        vfda_legal and admin users (people list); readable labels of the targets (SC-41 #14) by target id
 */
export function auditAnswer(rows, accounts, filters, { staffIds = [], labels = {} } = {}) {
  const { fromMs, toMs } = dayBounds(filters);
  const matching = rows.filter(r => {
    if (filters.admin_id && r.admin_id !== filters.admin_id) return false;
    if (filters.action && r.action !== filters.action) return false;
    const t = Date.parse(r.logged_at);
    if (fromMs !== null && t < fromMs) return false;
    if (toMs !== null && t > toMs) return false;
    return true;
  }).sort((a, b) => Date.parse(b.logged_at) - Date.parse(a.logged_at) || String(b.audit_log_id).localeCompare(String(a.audit_log_id)));
  const total = matching.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = filters.page || 1;
  const person = (id) => {
    const a = accounts[id] || null;
    const former = isFormerMember(a);
    return { name: former ? null : a?.name ?? null, role: a?.role ?? null, former };
  };
  const entries = matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(r => {
    const p = person(r.admin_id);
    return { audit_log_id: r.audit_log_id, logged_at: r.logged_at, admin_id: r.admin_id, admin_name: p.name, admin_role: p.role,
      former_member: p.former, action: r.action, target_id: r.target_id, target_href: targetHref(r.action, r.target_id),
      target_label: labels[r.target_id] ?? null };
  });
  const ids = [...new Set([...staffIds, ...rows.map(r => r.admin_id)])].filter(Boolean);
  const people = ids.map(id => { const p = person(id); return { user_id: id, name: p.name, role: p.role, former_member: p.former }; })
    .sort((a, b) => String(a.name ?? '~').localeCompare(String(b.name ?? '~'), 'vi'));
  const actions = [...new Set(rows.map(r => r.action))].sort();
  return { entries, page, pages, total, people, actions };
}
