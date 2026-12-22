'use client';
// SC-39 in the order of docs/screens/screen-spec-SC-39.md: title and period (#3), Month / Quarter / Year (#4), period
// picker with no future period (#5), Charts / Data table (#6), the six indicators (#7–#12) each with its sample size
// (#13), Prepare quarterly report in the Quarter view (#14, FR-007), the data-source note (#15). Only app/components/ui/ and tokens;
// every text from lib/i18n (FR-003..FR-005, BR-003, Q1, SR-391–SR-395).
import { useEffect, useState } from 'react';
import { useT } from '../../../lib/i18n/client.js';
import { formatDate, formatTime } from '../../../lib/i18n/format.js';
import { demandView } from '../../../lib/demand/view.js';
import PageHeader from '../../components/ui/page-header.js';
import Tabs from '../../components/ui/tabs.js';
import Select from '../../components/ui/select.js';
import Panel from '../../components/ui/panel.js';
import Badge from '../../components/ui/badge.js';
import Notice from '../../components/ui/notice.js';
import Button from '../../components/ui/button.js';
import DataTable from '../../components/ui/data-table.js';
import LoadingState from '../../components/ui/loading-state.js';
import ErrorState from '../../components/ui/error-state.js';
import DemandChart from './demand-chart.js';
import { useItemLabel } from './labels.js';
import styles from './demand.module.css';

const COUNT = { month: 24, quarter: 8, year: 5 };
const pad = (n) => String(n).padStart(2, '0');
const dmy = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** The periods offered by the picker, newest first, from the current one back (no future period, SC-39 #5). */
export function periodStarts(granularity, today) {
  const [y, m] = today.split('-').map(Number);
  const out = [];
  if (granularity === 'year') for (let i = 0; i < COUNT.year; i += 1) out.push(`${y - i}-01-01`);
  if (granularity === 'month') for (let i = 0; i < COUNT.month; i += 1) { const d = new Date(Date.UTC(y, m - 1 - i, 1)); out.push(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-01`); }
  if (granularity === 'quarter') {
    const q0 = m - ((m - 1) % 3);
    for (let i = 0; i < COUNT.quarter; i += 1) { const d = new Date(Date.UTC(y, q0 - 1 - 3 * i, 1)); out.push(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-01`); }
  }
  return out;
}

const vietnamToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

export default function DemandClient({ initial, initialPeriod }) {
  const t = useT();
  const [granularity, setGranularity] = useState(initialPeriod.granularity);
  const [start, setStart] = useState(initialPeriod.start);
  const [body, setBody] = useState(initial);
  const [state, setState] = useState(initial ? 'ready' : 'failed');
  const [view, setView] = useState('charts');
  const [preparing, setPreparing] = useState(false);
  const [prepareFailed, setPrepareFailed] = useState(false);

  // Below 768 px the data table is shown first (plan: the charts are desktop-first).
  useEffect(() => {
    if (window.matchMedia('(max-width: 767px)').matches) setView('table');
  }, []);

  const periodName = (g, s) => {
    const year = s.slice(0, 4);
    if (g === 'quarter') return t('demand.period.quarter', { q: Math.floor((Number(s.slice(5, 7)) - 1) / 3) + 1, year });
    if (g === 'month') return t('demand.period.month', { month: s.slice(5, 7), year });
    return t('demand.period.year', { year });
  };

  async function load(g, s) {
    setGranularity(g);
    setStart(s);
    setState('loading');
    try {
      const res = await fetch(`/api/admin/demand?${new URLSearchParams({ granularity: g, start: s })}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      setBody(await res.json());
      setState('ready');
    } catch {
      setBody(null);
      setState('failed');
    }
  }

  const itemLabel = useItemLabel();

  const shown = state === 'ready' && body ? demandView(body) : null;
  const period = shown ? body.period : { granularity, start, end: start };
  const starts = periodStarts(granularity, vietnamToday());
  const lead = shown ? t('demand.lead', { period: periodName(period.granularity, period.start), start: dmy(period.start), end: dmy(period.end) }) : null;

  // #14: freezes the figures of the shown quarter and opens SC-40 (FR-007); no data → disabled.
  const hasData = Boolean(shown?.panels.some(p => p.status === 'ok'));
  async function prepare() {
    setPreparing(true);
    setPrepareFailed(false);
    try {
      const res = await fetch('/api/admin/reports', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ start: period.start }) });
      if (!res.ok) throw new Error(String(res.status));
      window.location.assign(`/admin/reports?start=${period.start}`);
    } catch {
      setPreparing(false);
      setPrepareFailed(true);
    }
  }
  const prepareButton = granularity === 'quarter' && shown && period.granularity === 'quarter' ? (
    <Button onClick={prepare} busy={preparing} disabled={!hasData}>{t('reports.prepare')}</Button>
  ) : null;

  function onGranularity(g) {
    const first = periodStarts(g, vietnamToday())[0];
    load(g, first);
  }

  return (
    <div className={styles.page}>
      <PageHeader eyebrow={t('moderation.eyebrow')} title={t('demand.title')} lead={lead} actions={prepareButton} />
      {prepareFailed ? <Notice tone="danger" role="status" title={t('reports.error.action')} /> : null}

      <div className={styles.controls}>
        <div className={styles.periodControls}>
          <Tabs label={t('demand.granularity')} idPrefix="granularity" value={granularity} onChange={onGranularity}
            items={['month', 'quarter', 'year'].map(g => ({ id: g, label: t(`demand.granularity.${g}`) }))} />
          <Select label={t('demand.period')} className={styles.picker} value={start}
            onChange={(e) => load(granularity, e.target.value)}
            options={starts.map(s => ({ value: s, label: periodName(granularity, s) }))} />
        </div>
        <Tabs label={t('demand.view')} idPrefix="view" value={view} onChange={setView}
          items={[{ id: 'charts', label: t('demand.view.charts') }, { id: 'table', label: t('demand.view.table') }]} />
      </div>

      {state === 'loading' ? <LoadingState label={t('demand.loading', { period: periodName(granularity, start) })} lines={6} /> : null}
      {state === 'failed' ? <ErrorState title={t('demand.error.load')} retryLabel={t('demand.retry')} onRetry={() => load(granularity, start)} /> : null}

      {shown ? (
        <>
          <div role="tabpanel" id={`view-panel-${view}`} aria-labelledby={`view-tab-${view}`} className={styles.grid}>
            {shown.panels.map((p, index) => (
              <IndicatorPanel key={p.id} panel={p} number={index + 1} view={view} t={t} itemLabel={itemLabel} />
            ))}
          </div>
          <Notice tone="info" title={t(shown.source.key, {
            computed_at: shown.source.values.computed_at ? `${formatDate(shown.source.values.computed_at)} ${formatTime(shown.source.values.computed_at)}` : ''
          })} />
        </>
      ) : null}
    </div>
  );
}

function IndicatorPanel({ panel, number, view, t, itemLabel }) {
  const name = t(panel.name_key);
  const sample = t(panel.sample.key, panel.sample.values);
  const ok = panel.status === 'ok';
  const groups = panel.id === 'I3' ? ['provinces', 'scene_types'] : [null];
  const pctText = (pct) => t('demand.pct_value', { pct });
  const barsOf = (group) => panel.bars.filter(b => (group ? b.group === group : true)).map((b, i) => ({
    key: `${b.label}-${i}`, label: itemLabel(b), value: b.value, pct: b.pct,
    note: panel.id === 'I5' ? (() => { const row = panel.table.rows.find(r => r.label === b.label); return typeof row?.pct === 'number' ? pctText(row.pct) : undefined; })() : undefined
  }));
  const rowsOf = (group) => panel.table.rows.filter(r => (group ? r.group === group : true)).map((r, i) => ({
    id: `${r.label}-${i}`, label: itemLabel(r), value: r.value, pct: typeof r.pct === 'number' ? pctText(r.pct) : '—'
  }));
  const columns = [
    { key: 'label', label: t('demand.col.label') },
    { key: 'value', label: t('demand.col.value'), align: 'end' },
    ...(panel.id === 'I5' ? [{ key: 'pct', label: t('demand.col.pct'), align: 'end' }] : [])
  ];

  return (
    <Panel as="section" className={styles.card} aria-labelledby={`indicator-${panel.id}`}>
      <h2 id={`indicator-${panel.id}`} className={styles.cardTitle}>
        <span className={styles.number}>{number}</span> {name}
      </h2>
      <div className={styles.meta}>
        <Badge label={sample} />
        <span className={styles.source}>{t(panel.source_key)}</span>
      </div>
      {!ok ? (
        <div className={panel.status === 'post_launch' ? styles.empty : styles.emptyQuiet}>
          <p className={styles.emptyTitle}>{t(panel.status_key)}</p>
          <p className={styles.emptyNote}>{t(panel.status === 'post_launch' ? 'demand.status.post_launch_note' : 'demand.status.not_enough_note')}</p>
        </div>
      ) : (
        groups.map((group) => (
          <div key={group ?? 'all'} className={styles.group}>
            {group ? <h3 className={styles.groupTitle}>{t(`demand.group.${group}`)}</h3> : null}
            {view === 'charts' ? (
              <DemandChart bars={barsOf(group)} tone={group === 'scene_types' ? 'teal' : 'navy'}
                label={t('demand.chart_label', { name: group ? `${name} · ${t(`demand.group.${group}`)}` : name })} />
            ) : (
              <DataTable columns={columns} rows={rowsOf(group)} rowKey="id"
                caption={t('demand.caption', { name: group ? `${name} · ${t(`demand.group.${group}`)}` : name, n: sample })} captionHidden />
            )}
          </div>
        ))
      )}
    </Panel>
  );
}
