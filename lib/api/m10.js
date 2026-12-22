// Shared plumbing of the M10 Route Handlers of slices 2–5 (contracts/audit-api.contract.md, demand-reports-api.contract.md).
// The role check comes first (401 signed out, 403 any other role); M10Error → its status; anything else is a 500.
// Error bodies { error, message, fields?, ... } carry the English text of a dictionary key; screens translate the codes.
import { getSession } from '../auth/session.js';
import { apiMessage } from '../i18n/index.js';

const STATUS = { UNAUTHENTICATED: 401, FORBIDDEN: 403, NOT_FOUND: 404, NO_DATA: 409, REREAD_REQUIRED: 409, VALIDATION_ERROR: 422 };

export function m10Error(prefix, code, extra = {}) {
  return Response.json({ error: code, message: apiMessage(`${prefix}.api.${code.toLowerCase()}`), ...extra }, { status: STATUS[code] ?? 500 });
}

/**
 * @param {(req: Request, params: object, session: object) => Promise<Response>} handler
 * @param {{ roles: string[], prefix: string }} options prefix of the dictionary keys (audit, demand, reports, adminhome)
 */
export function m10Route(handler, { roles, prefix }) {
  return async (req, { params } = {}) => {
    const session = await getSession({ headers: req.headers });
    if (!session.isAuthenticated) return m10Error(prefix, 'UNAUTHENTICATED');
    if (!roles.includes(session.role)) return m10Error(prefix, 'FORBIDDEN');
    try {
      return await handler(req, params || {}, session);
    } catch (err) {
      if (err?.name === 'M10Error' && STATUS[err.code]) {
        return m10Error(prefix, err.code, { ...(err.fields ? { fields: err.fields } : {}), ...(err.extra || {}) });
      }
      console.error(`M10 ${prefix} route error:`, err?.message);
      return Response.json({ error: 'INTERNAL_ERROR', message: apiMessage(`${prefix}.api.internal_error`) }, { status: 500 });
    }
  };
}

/** The query string as a plain object. */
export const searchOf = (req) => Object.fromEntries(new URL(req.url).searchParams.entries());

/** The JSON body, or {} when it is missing or malformed. */
export async function bodyOf(req) {
  try { return (await req.json()) ?? {}; } catch { return {}; }
}
