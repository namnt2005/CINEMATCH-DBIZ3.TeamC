// What SC-39 shows for a GET /api/admin/demand body (specs/010-m10-backoffice T064, research R5, R12).
// FR-003, FR-004, BR-003, Q1. Text stays as dictionary keys; the screen translates them and the raw labels
// (segment and format codes, ISO country codes, province names, scene-type codes).
const STATUS_KEY = { not_enough_data: 'demand.status.not_enough_data', post_launch: 'demand.status.post_launch' };

const widths = (items) => {
  const max = Math.max(0, ...items.map(i => i.value));
  return items.map(i => ({ ...i, pct: max > 0 ? Math.round((i.value / max) * 1000) / 10 : 0 }));
};

function figures(indicator) {
  const v = indicator.value;
  switch (indicator.id) {
    case 'I1': {
      const bars = widths(v.map(c => ({ kind: 'segment_format', label: `${c.segment}|${c.format}`, value: c.count })));
      return { bars, rows: bars.map(({ kind, label, value }) => ({ kind, label, value })) };
    }
    case 'I2': {
      const bars = widths(v.map(c => ({ kind: 'country', label: c.country, value: c.count })));
      return { bars, rows: bars.map(({ kind, label, value }) => ({ kind, label, value })) };
    }
    case 'I3': {
      const provinces = widths(v.provinces.map(p => ({ kind: 'province', group: 'provinces', label: p.name ?? String(p.province_id), value: p.count })));
      const scenes = widths(v.scene_types.map(s => ({ kind: 'scene_type', group: 'scene_types', label: s.scene_type, value: s.count })));
      const bars = [...provinces, ...scenes];
      return { bars, rows: bars.map(({ kind, group, label, value }) => ({ kind, group, label, value })) };
    }
    case 'I5': {
      const steps = [
        { label: 'created', value: v.base, pct: null },
        { label: 'requested', value: v.requested, pct: v.requested_pct },
        { label: 'confirmed', value: v.confirmed, pct: v.confirmed_pct }
      ];
      const bars = steps.map(s => ({ kind: 'conversion', label: s.label, value: s.value, pct: v.base > 0 ? Math.round((s.value / v.base) * 1000) / 10 : 0 }));
      const rows = steps.map(s => (s.pct === null || s.pct === undefined
        ? { kind: 'conversion', label: s.label, value: s.value }
        : { kind: 'conversion', label: s.label, value: s.value, pct: s.pct }));
      return { bars, rows };
    }
    default:
      return { bars: [], rows: [] };
  }
}

export function demandView(body) {
  const panels = (body?.indicators || []).map((indicator) => {
    const ok = indicator.status === 'ok' && indicator.value !== null && indicator.value !== undefined;
    const { bars, rows } = ok ? figures(indicator) : { bars: [], rows: [] };
    return {
      id: indicator.id,
      name_key: `demand.indicator.${indicator.id}`,
      source_key: `demand.indicator.${indicator.id}.source`,
      status: indicator.status,
      status_key: STATUS_KEY[indicator.status] ?? null,
      sample: { key: 'demand.sample', values: { n: indicator.sample_size } },
      bars,
      table: { rows }
    };
  });
  return { panels, source: { key: 'demand.source', values: { computed_at: body?.computed_at ?? null } } };
}
