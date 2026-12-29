// Comparison basket of SC-14 / SC-16 / SC-17 (specs/011-m3-compare research R1–R2, data-model §2; FR-016).
// Up to 4 location slugs, no duplicates, insertion order kept, in sessionStorage so it lasts for the session and a
// reload (SR-181). Pure functions: the storage object is passed in, so they run without a browser.

export const BASKET_KEY = 'cinematch.compare';
export const MAX_COMPARE = 4;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isSlug = (s) => typeof s === 'string' && SLUG.test(s);

/** Adds a slug; a fifth one is refused (spec edge case), a duplicate changes nothing. */
export function add(slugs, slug) {
  const list = Array.isArray(slugs) ? slugs : [];
  if (list.includes(slug)) return { slugs: list, refused: null };
  if (list.length >= MAX_COMPARE) return { slugs: list, refused: 'max' };
  return { slugs: [...list, slug], refused: null };
}

export function remove(slugs, slug) {
  return (Array.isArray(slugs) ? slugs : []).filter((s) => s !== slug);
}

/** The `ids` of an address: the first 4 valid slugs; the rest (invalid or beyond 4) in dropped (R2). */
export function fromAddress(ids) {
  const parts = Array.isArray(ids) ? ids : String(ids ?? '').split(',');
  const slugs = [];
  const dropped = [];
  for (const raw of parts.map((p) => String(p).trim()).filter(Boolean)) {
    if (slugs.includes(raw)) continue;
    if (isSlug(raw) && slugs.length < MAX_COMPARE) slugs.push(raw);
    else dropped.push(raw);
  }
  return { slugs, dropped };
}

/** The stored basket; anything that is not a list of up to 4 slugs reads as empty. */
export function read(storage) {
  try {
    const value = JSON.parse(storage?.getItem?.(BASKET_KEY) ?? '[]');
    if (!Array.isArray(value) || value.length > MAX_COMPARE || !value.every(isSlug)) return [];
    return [...new Set(value)];
  } catch {
    return [];
  }
}

export function write(storage, slugs) {
  try {
    storage?.setItem?.(BASKET_KEY, JSON.stringify(Array.isArray(slugs) ? slugs.slice(0, MAX_COMPARE) : []));
  } catch {
    // storage full or blocked: the basket lives only in the page until the next write
  }
}
