// The demand index (FR-003, BR-003, Q1, D3, research R5): one pure function used by both data sources,
// by SC-39, by the quarterly report and by the admin overview.
import { inPeriod } from './period.js';

export const INDICATORS = ['I1', 'I2', 'I3', 'I4', 'I5', 'I6'];
export const MIN_SAMPLE = 5;
const TOP = 10;

const pct = (part, base) => (base >= MIN_SAMPLE ? Math.round((part / base) * 1000) / 10 : null);

function tally(items, keyOf) {
  const counts = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (key === undefined || key === null || key === '') continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()];
}

const byCount = (a, b) => b.count - a.count || String(a.label).localeCompare(String(b.label));

function indicator(id, sample, value) {
  if (sample < MIN_SAMPLE) return { id, status: 'not_enough_data', sample_size: sample, value: null };
  return { id, status: 'ok', sample_size: sample, value };
}

/**
 * demandIndex({ projects, provinces, queries, requests }, period) → { indicators: [I1..I6] }.
 * Projects are counted by created_at (D3), queries by created_at, requests by sent_at, all in Vietnam time.
 * The sample size of I3 is the number of projects created in the period (agent's choice: R5 does not say).
 */
export function demandIndex(rows = {}, period) {
  const projects = (rows.projects || []).filter(p => inPeriod(p.created_at, period));
  const ids = new Set(projects.map(p => p.project_id));
  const n = projects.length;

  const i1 = tally(projects, p => `${p.segment}\u0000${p.format}`)
    .map(([key, count]) => { const [segment, format] = key.split('\u0000'); return { segment, format, count, label: key }; })
    .sort(byCount).map(({ label, ...v }) => v);

  const i2 = tally(projects, p => p.country)
    .map(([country, count]) => ({ country, count, label: country })).sort(byCount).map(({ label, ...v }) => v);

  const provinces = tally((rows.provinces || []).filter(r => ids.has(r.project_id)), r => r.province_id)
    .map(([province_id, count]) => ({ province_id, count, label: province_id })).sort(byCount).slice(0, TOP).map(({ label, ...v }) => v);
  const scenes = tally((rows.queries || []).filter(q => inPeriod(q.created_at, period)).flatMap(q => q.scene_types || []), s => s)
    .map(([scene_type, count]) => ({ scene_type, count, label: scene_type })).sort(byCount).slice(0, TOP).map(({ label, ...v }) => v);

  const sent = (rows.requests || []).filter(r => ids.has(r.project_id) && inPeriod(r.sent_at, period));
  const requested = new Set(sent.map(r => r.project_id)).size;
  const confirmed = new Set(sent.filter(r => r.status === 'confirmed').map(r => r.project_id)).size;

  return {
    indicators: [
      indicator('I1', n, i1),
      indicator('I2', n, i2),
      indicator('I3', n, { provinces, scene_types: scenes }),
      { id: 'I4', status: 'post_launch', sample_size: 0, value: null },
      indicator('I5', n, { base: n, requested, confirmed, requested_pct: pct(requested, n), confirmed_pct: pct(confirmed, requested) }),
      { id: 'I6', status: 'post_launch', sample_size: 0, value: null }
    ]
  };
}
