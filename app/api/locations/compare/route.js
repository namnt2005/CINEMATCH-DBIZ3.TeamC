// GET /api/locations/compare (specs/011-m3-compare contracts/compare-api.contract.md; FR-016, FR-017, BR-003,
// BR-005, BR-008, Q4). A static folder, so Next.js resolves it before app/api/locations/[slug]/ (research R3).
import { getCompareLocations } from '../../../../lib/db/compare.js';
import { buildComparison } from '../../../../lib/locations/compare.js';
import { MAX_COMPARE } from '../../../../lib/locations/basket.js';
import { getSession } from '../../../../lib/auth/session.js';
import { apiMessage } from '../../../../lib/i18n/index.js';

export const dynamic = 'force-dynamic';

const ERRORS = { NO_LOCATIONS: [400, 'compare.api.no_locations'], TOO_MANY_LOCATIONS: [422, 'compare.api.too_many'] };
const fail = (code) => Response.json({ error: code, message: apiMessage(ERRORS[code][1]) }, { status: ERRORS[code][0] });

/** The SC-14 query of the address; SC-14 writes the month as shoot_month, the contract names it month. */
function queryFrom(params) {
  return {
    scene_types: (params.get('scene_types') || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
    crew_size: params.get('crew_size') || null,
    shoot_month: params.get('shoot_month') || params.get('month') || null
  };
}

export async function GET(req) {
  try {
    const params = new URL(req.url).searchParams;
    const ids = [...new Set((params.get('ids') || '').split(',').map((s) => s.trim()).filter(Boolean))];
    if (ids.length === 0) return fail('NO_LOCATIONS');
    // R2: more than 4 is refused as a whole, nothing else returned
    if (ids.length > MAX_COMPARE) return fail('TOO_MANY_LOCATIONS');

    const session = await getSession({ headers: req.headers });
    const locations = await getCompareLocations(ids);
    const found = new Set(locations.map((l) => l.slug));
    // BR-008: unknown and unpublished slugs share one reason, so an unpublished location is not revealed
    const dropped = ids.filter((s) => !found.has(s)).map((slug) => ({ slug, reason: 'not_found' }));

    const table = buildComparison(locations, queryFrom(params), {}, session.isAuthenticated);
    const context = table.query.shoot_month ? { shoot_month: table.query.shoot_month } : {};
    return Response.json({ columns: table.columns, rows: table.rows, dropped, context }, { status: 200 });
  } catch (err) {
    console.error('Compare error:', err);
    return Response.json({ error: 'INTERNAL_ERROR', message: 'Failed to load the comparison.' }, { status: 500 });
  }
}
