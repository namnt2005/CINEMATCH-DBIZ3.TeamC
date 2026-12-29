// GET and POST /api/projects/:id/shortlist (specs/011-m3-compare contracts/shortlist-api.contract.md; FR-018, BR-008,
// decisions 8, 9, 10). There is no DELETE: nothing is removed from a shortlist (decision 10), Next.js answers 405.
import { listShortlist, setShortlist } from '../../../../../lib/db/shortlist.js';
import { memberSession, isUuid, readBody } from '../../../../../lib/api/projects.js';
import { apiMessage } from '../../../../../lib/i18n/index.js';

export const dynamic = 'force-dynamic';

const STATUS = { UNAUTHENTICATED: 401, FORBIDDEN: 403, PROJECT_NOT_FOUND: 404, LOCATION_NOT_FOUND: 404, NOT_PUBLISHED: 409, INVALID_ROLE: 422 };
const fail = (code) => Response.json({ error: code, message: apiMessage(`compare.set.error.${code}`) }, { status: STATUS[code] });

async function guarded(req, params, run) {
  try {
    const session = await memberSession(req);
    if (!session) return fail('UNAUTHENTICATED');
    if (!isUuid(params?.id)) return fail('PROJECT_NOT_FOUND');
    return Response.json(await run(session, params.id), { status: 200 });
  } catch (err) {
    if (err?.name === 'ShortlistError' && STATUS[err.code]) return fail(err.code);
    console.error('Shortlist error:', err);
    return Response.json({ error: 'INTERNAL_ERROR', message: 'Failed to update the shortlist.' }, { status: 500 });
  }
}

export async function GET(req, { params }) {
  return guarded(req, params, async (session, id) => {
    const { entries, permission } = await listShortlist(session, id);
    return { entries, can_edit: ['owner', 'edit'].includes(permission) };
  });
}

export async function POST(req, { params }) {
  return guarded(req, params, async (session, id) => {
    const body = await readBody(req);
    return setShortlist(session, id, body.location_slug, body.role);
  });
}
