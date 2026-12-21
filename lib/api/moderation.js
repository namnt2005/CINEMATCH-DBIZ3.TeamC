// Shared plumbing of the M10 moderation Route Handlers (specs/010-m10-backoffice contracts/moderation-api.contract.md).
// vfda_staff or admin; 401 signed out, 403 any other role. Error bodies { error, message, fields? } with the English
// text of a dictionary key (as lib/api/checks.js); screens translate from the code and the field keys.
import { getSession } from '../auth/session.js';
import { apiMessage } from '../i18n/index.js';

const STATUS = { UNAUTHENTICATED: 401, FORBIDDEN: 403, NOT_FOUND: 404, NOT_PENDING: 409, VALIDATION_ERROR: 422 };

export function moderationError(code, extra = {}) {
  return Response.json({ error: code, message: apiMessage(`moderation.api.${code.toLowerCase()}`), ...extra }, { status: STATUS[code] ?? 500 });
}

/** Wraps a handler: the role check first, then ModerationError → its response; anything else is a 500. */
export function moderationRoute(handler) {
  return async (req, { params } = {}) => {
    const session = await getSession({ headers: req.headers });
    if (!session.isAuthenticated) return moderationError('UNAUTHENTICATED');
    if (!['vfda_staff', 'admin'].includes(session.role)) return moderationError('FORBIDDEN');
    try {
      return await handler(req, params || {}, session);
    } catch (err) {
      if (err?.name === 'ModerationError' && STATUS[err.code]) return moderationError(err.code, err.fields ? { fields: err.fields } : {});
      console.error('Moderation error:', err?.message);
      return Response.json({ error: 'INTERNAL_ERROR', message: apiMessage('moderation.api.internal_error') }, { status: 500 });
    }
  };
}
