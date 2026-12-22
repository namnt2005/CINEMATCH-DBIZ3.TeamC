// Error of the M10 audit, demand, report and overview data layers (specs/010-m10-backoffice, slices 2–5).
// The routes map the code to an HTTP status (lib/api/m10.js). `fields` holds a dictionary key per field;
// `extra` holds more of the answer (for example the unreferenced numbers of a report).
export class M10Error extends Error {
  constructor(code, fields = null, extra = null) {
    super(code);
    this.name = 'M10Error';
    this.code = code;
    if (fields) this.fields = fields;
    if (extra) this.extra = extra;
  }
}

/** Throws UNAUTHENTICATED or FORBIDDEN unless the session has one of the roles. */
export function requireRole(session, roles) {
  if (!session?.isAuthenticated) throw new M10Error('UNAUTHENTICATED');
  if (!roles.includes(session.role)) throw new M10Error('FORBIDDEN');
}

export const STAFF_ROLES = Object.freeze(['vfda_staff', 'admin']);
export const ADMIN_ROLES = Object.freeze(['admin']);
export const BACKOFFICE_ROLES = Object.freeze(['vfda_staff', 'vfda_legal', 'admin']);
