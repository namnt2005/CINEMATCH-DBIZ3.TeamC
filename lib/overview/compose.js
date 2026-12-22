// The SC-34 overview from the owning modules' own sources (specs/010-m10-backoffice T098, research R10).
// SR-371, SR-372, FR-001, FR-004, FR-008, BR-003, OQ 4, OQ 11. Each tile and panel is read on its own: a source that
// fails marks only its own tile or panel as failed, the others are still answered.
import { requireRole, BACKOFFICE_ROLES, STAFF_ROLES, ADMIN_ROLES } from '../m10/errors.js';
import { adminMenu } from '../admin/menu.js';
import { currentPeriod } from '../demand/period.js';

/** The four work tiles, in screen order (SC-34 #4–#7); each is a menu key, shown only to the roles of that item. */
export const TILE_KEYS = Object.freeze(['moderation', 'verification', 'locations', 'legal_rules']);
export const LATEST_COUNT = 4;

/** SC-34 #10: I1 total, I2 country count, I5 confirmed, each null when its indicator is not 'ok' (BR-003, SR-375). */
export function demandSummary(index, period) {
  const by = Object.fromEntries((index?.indicators || []).map(i => [i.id, i]));
  const ok = (id) => by[id]?.status === 'ok' && by[id].value !== null && by[id].value !== undefined;
  return {
    period,
    i1_total: ok('I1') ? by.I1.sample_size : null,
    i2_countries: ok('I2') ? by.I2.value.length : null,
    i5_confirmed: ok('I5') ? by.I5.value.confirmed : null,
    statuses: { I1: by.I1?.status ?? null, I2: by.I2?.status ?? null, I5: by.I5?.status ?? null }
  };
}

async function settle(fn) {
  try {
    return { ok: true, value: await fn() };
  } catch {
    return { ok: false };
  }
}

/**
 * @param {{ role: string }} session
 * @param {{ moderation, verification, locations, legal_rules, demand, report, latest }} sources functions;
 *   a tile source answers { count, oldest?, detail? }; demand(period) answers the demand-index body; report(period)
 *   answers { exists, status }; latest() answers audit entries, newest first
 */
export async function composeOverview(session, sources, { today } = {}) {
  requireRole(session, BACKOFFICE_ROLES);
  const menu = Object.fromEntries(adminMenu(session.role).map(item => [item.key, item]));
  const keys = TILE_KEYS.filter(key => menu[key]);
  const period = currentPeriod('quarter', today ? { today } : {});
  const staff = STAFF_ROLES.includes(session.role);
  const admin = ADMIN_ROLES.includes(session.role);

  const [tiles, demand, report, latest] = await Promise.all([
    Promise.all(keys.map(async (key) => {
      const got = await settle(() => sources[key]());
      return got.ok
        ? { key, href: menu[key].href, count: got.value.count, oldest: got.value.oldest ?? null, detail: got.value.detail ?? null }
        : { key, href: menu[key].href, count: null, failed: true };
    })),
    staff ? settle(() => sources.demand(period)) : null,
    staff ? settle(() => sources.report(period)) : null,
    admin ? settle(() => sources.latest()) : null
  ]);

  const out = { role: session.role, tiles };
  // FR-004: the indicators are for vfda_staff and admin only, so vfda_legal gets neither key (OQ 11)
  if (staff) {
    out.demand = demand.ok ? demandSummary(demand.value, period) : { period, failed: true };
    out.report = report.ok ? { period, status: report.value?.exists ? report.value.status : 'none' } : { period, failed: true };
  }
  // OQ 4: the latest actions are for admin only (the audit log is admin-only, FR-009)
  out.latest_actions = admin && latest.ok ? latest.value.slice(0, LATEST_COUNT) : [];
  if (admin && !latest.ok) out.latest_failed = true;
  return out;
}
