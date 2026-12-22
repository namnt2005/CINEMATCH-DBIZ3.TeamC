// Periods of the demand index (FR-005, research R5): a month, a quarter or a year, from its first day,
// ending on its last day, in Vietnam time (UTC+7). A period that starts after today is refused.
export const GRANULARITIES = ['month', 'quarter', 'year'];
export const PERIOD_ERROR = 'demand.error.period';
const VN_OFFSET_MS = 7 * 3600e3;

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Today's date in Vietnam time, as YYYY-MM-DD. */
export function todayInVietnam(now = new Date()) {
  return new Date(now.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/** The Vietnam day of an instant, as YYYY-MM-DD ('' when the instant is not a time). */
export function vietnamDay(instant) {
  const t = Date.parse(instant);
  return Number.isNaN(t) ? '' : new Date(t + VN_OFFSET_MS).toISOString().slice(0, 10);
}

function parseDay(value) {
  const m = ISO_DAY.exec(typeof value === 'string' ? value : '');
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return { y, mo, d };
}

const pad = (n) => String(n).padStart(2, '0');
const lastDay = (y, mo) => new Date(Date.UTC(y, mo, 0)).getUTCDate();

/**
 * periodOf('quarter', '2026-07-01', { today }) → { ok: true, value: { granularity, start, end } }
 * or { ok: false, error: 'demand.error.period' } for a bad granularity, a date that is not the first day
 * of such a period, or a period that starts after today.
 */
export function periodOf(granularity, start, { today = todayInVietnam() } = {}) {
  const fail = { ok: false, error: PERIOD_ERROR };
  if (!GRANULARITIES.includes(granularity)) return fail;
  const day = parseDay(start);
  if (!day || day.d !== 1) return fail;
  let endMonth;
  if (granularity === 'month') endMonth = day.mo;
  else if (granularity === 'quarter') {
    if ((day.mo - 1) % 3 !== 0) return fail;
    endMonth = day.mo + 2;
  } else {
    if (day.mo !== 1) return fail;
    endMonth = 12;
  }
  if (start > today) return fail;
  const end = `${day.y}-${pad(endMonth)}-${pad(lastDay(day.y, endMonth))}`;
  return { ok: true, value: { granularity, start, end } };
}

/** True when the instant falls in the period, read in Vietnam time. */
export function inPeriod(instant, period) {
  if (!instant || !period) return false;
  const day = vietnamDay(instant);
  return day !== '' && day >= period.start && day <= period.end;
}

/** The current period of a granularity that contains today (Vietnam time). */
export function currentPeriod(granularity, { today = todayInVietnam() } = {}) {
  const [y, mo] = today.split('-').map(Number);
  const first = granularity === 'year' ? 1 : granularity === 'quarter' ? mo - ((mo - 1) % 3) : mo;
  return periodOf(granularity, `${y}-${pad(first)}-01`, { today }).value;
}

/** The quarter number (1–4) of a period start. */
export const quarterOf = (start) => Math.floor((Number(String(start).slice(5, 7)) - 1) / 3) + 1;
