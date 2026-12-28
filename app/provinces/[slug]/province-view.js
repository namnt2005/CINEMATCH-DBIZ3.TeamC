// Pure display rules of SC-18 Province readiness and of /provinces/method (specs/011-m3-compare research R8–R10;
// FR-019, FR-020, Q4, SR-192 … SR-195, decision 4). The numbers come from v_province_readiness; nothing is computed here
// except rounding for display (stored NUMERIC(5,2), shown with 1 decimal).
import { COMPONENT_KEYS, MIN_VERIFIED_LOCATIONS, CONTACT_WINDOW_MONTHS } from '../../../lib/provinces/shape.js';

const NONE = '—';
const SMALL_BELOW = 10;
const fmt = (value, locale) => new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { maximumFractionDigits: 1 }).format(Number(value));

/** The index with exactly 1 decimal, or — (US-5 Scenario 2). */
export function indexText(index, locale = 'en') {
  if (index === null || index === undefined) return NONE;
  return new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Number(index));
}

/** SC-18 #3–#6 for a signed-in user: the index, k / 4, each component (raw, score, n, small sample) and the trend line. */
export function readinessModel(t, readiness, locale = 'en') {
  const components = readiness.components.map((c) => {
    const none = c.n === 0 || c.raw === null;
    let raw = NONE;
    if (!none) raw = c.key === 'verified_partners' ? t('province.c3_raw', { count: c.raw }) : `${fmt(c.raw, locale)}%`;
    return {
      key: c.key,
      label: t(`province.c.${c.key}`),
      raw,
      score: none || c.score === null ? NONE : fmt(c.score, locale),
      n: String(c.n),
      small: c.n > 0 && c.small_sample ? t('province.small_sample') : ''
    };
  });
  return {
    value: indexText(readiness.index, locale),
    note: readiness.index === null || readiness.index === undefined ? t('province.not_enough') : '',
    used: t('province.used', { k: readiness.components_used }),
    components,
    trend: t('province.trend.hidden')
  };
}

/** Q4: what a guest sees — public facts only, never an index or a component value. */
export function guestModel(t, page) {
  const names = (page.province.merged_from || []).join(', ');
  return {
    name: page.province.name,
    merged_note: names ? t('province.merged_note', { names }) : '',
    locations: t('province.view_locations', { count: page.location_count, name: page.province.name }),
    locations_href: page.locations_href,
    sign_in: true
  };
}

/** SR-194: *Quảng Nam is now part of Đà Nẵng* after a redirect from an old name. */
export function mergerLine(t, from, name) {
  return from ? t('province.merged_from', { old: from, name }) : '';
}

/** SR-193: the public method page — components, sources, weights, re-weighting, condition, small sample. */
export function methodModel(t) {
  return {
    components: COMPONENT_KEYS.map((key) => ({
      key,
      label: t(`province.c.${key}`),
      measure: t(`province.method.measure.${key}`),
      sample: t(`province.method.sample.${key}`),
      weight: '25%'
    })),
    formula: t('province.method.formula'),
    missing: t('province.method.missing'),
    condition: t('province.method.condition', { min: MIN_VERIFIED_LOCATIONS, months: CONTACT_WINDOW_MONTHS }),
    small: t('province.method.small', { n: SMALL_BELOW })
  };
}

/** SC-16 breadcrumb → SC-18 (build-log §3 row 114): a member opens the page, a guest signs in first (Q4); no slug → null. */
export function provincePageHref(slug, signedIn) {
  if (!slug) return null;
  const href = `/provinces/${slug}`;
  return signedIn ? href : `/login?next=${encodeURIComponent(href)}`;
}
