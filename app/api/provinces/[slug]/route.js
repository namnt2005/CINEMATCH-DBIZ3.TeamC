// GET /api/provinces/:slug (specs/011-m3-compare contracts/province-api.contract.md; FR-019, FR-020, BR-006, BR-007,
// Clarifications Q4, decisions 3, 4, 15). An old province name redirects (308) before the sign-in check, because the
// redirect holds only public facts; everything else is for signed-in users only (401 with no province field).
import { getProvincePage } from '../../../../lib/db/provinces.js';
import { getSession } from '../../../../lib/auth/session.js';
import { apiMessage } from '../../../../lib/i18n/index.js';

export const dynamic = 'force-dynamic';

const fail = (code, status) => Response.json({ error: code, message: apiMessage(`province.api.${code}`) }, { status });

export async function GET(req, { params }) {
  try {
    const slug = String(params?.slug ?? '');
    const facts = await getProvincePage(slug, { signedIn: false });
    if (facts?.redirect) {
      const to = `/api/provinces/${facts.redirect.slug}?from=${encodeURIComponent(facts.redirect.from)}`;
      return new Response(null, { status: 308, headers: { location: to } });
    }
    const session = await getSession({ headers: req.headers });
    if (!session.isAuthenticated) return fail('UNAUTHENTICATED', 401);
    if (!facts) return fail('NOT_FOUND', 404);
    return Response.json(await getProvincePage(slug, { signedIn: true }), { status: 200 });
  } catch (err) {
    console.error('Province error:', err);
    return Response.json({ error: 'INTERNAL_ERROR', message: 'Failed to load the province.' }, { status: 500 });
  }
}
