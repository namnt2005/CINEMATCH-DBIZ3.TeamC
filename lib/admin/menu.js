// The shared admin menu (SC-34 #2, SR-371; specs/010-m10-backoffice tasks T010, T015, decision A-A1).
// The rights are copied from the role checks of the existing pages (app/admin/*/page.js); the new M10 pages follow
// research R10–R12. `ready` marks the pages that exist on this branch: the screen shows only those, so no menu link
// leads to a missing page while the slices are being built.
const STAFF = ['vfda_staff', 'admin'];

export const ADMIN_MENU = Object.freeze([
  { key: 'overview', href: '/admin', label: 'adminmenu.overview', roles: ['vfda_staff', 'vfda_legal', 'admin'], ready: false },
  { key: 'locations', href: '/admin/locations', label: 'adminmenu.locations', roles: STAFF, ready: true },
  { key: 'verification', href: '/admin/verification', label: 'adminmenu.verification', roles: STAFF, ready: true },
  { key: 'notices', href: '/admin/notices', label: 'adminmenu.notices', roles: STAFF, ready: true },
  { key: 'partner_invite', href: '/admin/partners/invite', label: 'adminmenu.partner_invite', roles: STAFF, ready: true },
  { key: 'legal_rules', href: '/admin/legal-rules', label: 'adminmenu.legal_rules', roles: ['vfda_legal', 'admin'], ready: true, readOnlyFor: ['admin'] },
  { key: 'moderation', href: '/admin/moderation', label: 'adminmenu.moderation', roles: STAFF, ready: true },
  { key: 'demand', href: '/admin/demand', label: 'adminmenu.demand', roles: STAFF, ready: false },
  { key: 'reports', href: '/admin/reports', label: 'adminmenu.reports', roles: STAFF, ready: false },
  { key: 'audit', href: '/admin/audit', label: 'adminmenu.audit', roles: ['admin'], ready: false }
]);

/**
 * The menu items one role may open, in menu order, with an optional count (e.g. pending moderation items).
 * @param {string} role
 * @param {Record<string, number>} [counts] by item key; shown only when given
 * @returns {{ key: string, href: string, label: string, ready: boolean, readOnly: boolean, count: number|null }[]}
 */
export function adminMenu(role, counts = {}) {
  return ADMIN_MENU.filter(item => item.roles.includes(role)).map(item => ({
    key: item.key, href: item.href, label: item.label, ready: item.ready,
    readOnly: (item.readOnlyFor || []).includes(role),
    count: Number.isFinite(counts?.[item.key]) ? counts[item.key] : null
  }));
}
