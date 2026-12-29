// Shared by the shortlist twins (specs/011-m3-compare data-model §4): the refusal codes, in rule order.
export const SHORTLIST_ROLES = Object.freeze(['primary', 'backup']);
export const EDIT_PERMISSIONS = Object.freeze(['owner', 'edit']);

export class ShortlistError extends Error {
  constructor(code) {
    super(code);
    this.name = 'ShortlistError';
    this.code = code;
  }
}

const isTrue = (v) => v === true || v === 'true' || v === 1;
export const isPublishedRow = (l) => Boolean(l) && l.intake_status === 'published' && isTrue(l.published);

/** One entry of GET /api/projects/:id/shortlist. */
export const asEntry = (row) => ({
  location_slug: row.slug,
  name_en: row.name_en,
  name_vi: row.name_vi,
  province: row.province_name ?? null,
  role: row.role,
  published: isPublishedRow(row)
});
