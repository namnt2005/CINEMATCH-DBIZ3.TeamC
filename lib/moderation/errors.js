// Error codes of the M10 moderation data layer (specs/010-m10-backoffice contracts/moderation-api.contract.md).
// The routes map them to HTTP statuses (lib/api/moderation.js).
export const MODERATION_ERRORS = Object.freeze(['UNAUTHENTICATED', 'FORBIDDEN', 'NOT_FOUND', 'NOT_PENDING', 'VALIDATION_ERROR']);

export class ModerationError extends Error {
  constructor(code, fields = null) {
    super(code);
    this.name = 'ModerationError';
    this.code = code;
    if (fields) this.fields = fields;
  }
}

/** The code of a PostgreSQL function error (RAISE EXCEPTION 'NOT_PENDING', or 42501), or null. */
export function moderationErrorCode(error) {
  if (error?.code === '42501') return 'FORBIDDEN';
  const text = String(error?.message || '').trim();
  return MODERATION_ERRORS.find(code => text === code || text.startsWith(`${code}:`)) ?? null;
}

/** Throws the ModerationError of a supabase-js result, or returns its data. */
export function moderationData({ data, error }) {
  if (!error) return data;
  const code = moderationErrorCode(error);
  if (code) throw new ModerationError(code);
  throw Object.assign(new Error(error.message), { code: error.code, cause: error });
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
