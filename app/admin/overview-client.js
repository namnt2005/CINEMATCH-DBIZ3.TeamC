'use client';
// SC-34 in the order of docs/screens/screen-spec-SC-34.md: greeting and date (#3), the four work tiles (#4–#7) each
// with its count, oldest item and link, each failing on its own, the latest admin actions for admin (#8) with
// Open audit log (#9), the demand summary (#10) and the report status (#11) for vfda_staff and admin only (FR-004).
// Only app/components/ui/ and tokens; every text from lib/i18n (SR-371–SR-375).
import { useState } from 'react';
import { useT, useLocale } from '../../lib/i18n/client.js';
import { formatDate, formatTime } from '../../lib/i18n/format.js';
import PageHeader from '../components/ui/page-header.js';
import Panel from '../components/ui/panel.js';
import Badge from '../components/ui/badge.js';
import Button from '../components/ui/button.js';
import DataTable from '../components/ui/data-table.js';
import EmptyState from '../components/ui/empty-state.js';
import ErrorState from '../components/ui/error-state.js';
import LoadingState from '../components/ui/loading-state.js';
import styles from './overview.module.css';

const TEAM = { moderation: 'vfda_staff', verification: 'vfda_staff', locations: 'vfda_staff', legal_rules: 'vfda_legal' };
const DAY = 86400e3;
const dmy = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
const quarterName = (t, start) => t('demand.period.quarter', { q: Math.floor((Number(start.slice(5, 7)) - 1) / 3) + 1, year: start.slice(0, 4) });

function greetingKey(now) {
  const hour = new Date(Date.parse(now) + 7 * 3600e3).getUTCHours();
  if (hour < 12) return 'adminhome.greeting.morning';
  if (hour < 18) return 'adminhome.greeting.afternoon';
  return 'adminhome.greeting.evening';
}

export default function OverviewClient({ initial, role, name, now }) {
  const t = useT();
  const locale = useLocale();
  const [data, setData] = useState(initial);
  const [state, setState] = useState(initial ? 'ready' : 'failed');

  async function reload() {
    setState('loading');
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      setData(await res.json());
      setState('ready');
    } catch {
      setState('failed');
    }
  }

  const title = name ? t(greetingKey(now), { name }) : t('adminhome.title');
  const header = (
    <PageHeader eyebrow={t('moderation.eyebrow')} title={title}
      lead={t('adminhome.lead', { date: `${formatDate(now)}, ${formatTime(now)}` })} />
  );

  if (state === 'loading' && !data) return <div className={styles.page}>{header}<LoadingState label={t('adminhome.loading')} lines={6} /></div>;
  if (state === 'failed' && !data) {
    return <div className={styles.page}>{header}<ErrorState title={t('adminhome.error.load')} retryLabel={t('adminhome.retry')} onRetry={reload} /></div>;
  }

  const admin = role === 'admin';
  const staff = role === 'vfda_staff' || admin;
  const nowMs = Date.parse(now);
  const loading = state === 'loading';

  return (
    <div className={styles.page}>
      {header}
      <p className={styles.note}>{t('adminhome.refresh_note')}</p>

      <ul className={styles.tiles}>
        {data.tiles.map(tile => (
          <li key={tile.key} className={styles.tileItem}>
            <Tile tile={tile} t={t} locale={locale} nowMs={nowMs} loading={loading} onRetry={reload} />
          </li>
        ))}
      </ul>

      {admin || staff ? (
        <div className={admin ? styles.lower : styles.lowerSolo}>
          {admin ? (
            <Panel as="section" aria-labelledby="latest-title" className={styles.latest}>
              <div className={styles.panelHead}>
                <h2 id="latest-title" className={styles.panelTitle}>{t('adminhome.latest.title')}</h2>
                <Button variant="text" size="small" href="/admin/audit">{t('adminhome.open_audit')}</Button>
              </div>
              {loading ? <LoadingState label={t('adminhome.loading')} lines={4} />
                : data.latest_failed ? <ErrorState title={t('adminhome.latest.failed')} retryLabel={t('adminhome.retry')} onRetry={reload} />
                  : (
                    <DataTable rowKey="audit_log_id" caption={t('adminhome.latest.title')} captionHidden rows={data.latest_actions}
                      empty={<EmptyState title={t('adminhome.latest.empty')} />}
                      columns={[
                        { key: 'time', label: t('audit.col.time'), render: (r) => `${formatDate(r.logged_at)} ${formatTime(r.logged_at)}` },
                        { key: 'person', label: t('audit.col.person'), render: (r) => (r.former_member ? t('audit.former_member') : (r.admin_name ?? '—')) },
                        { key: 'action', label: t('audit.col.action'), render: (r) => <span className={styles.code}>{r.action}</span> },
                        { key: 'target', label: t('audit.col.target'), render: (r) => (r.target_label ? (locale === 'vi' ? r.target_label.vi : r.target_label.en) : '—') }
                      ]} />
                  )}
              <p className={styles.muted}>{t('adminhome.latest.note')}</p>
            </Panel>
          ) : null}

          {staff ? (
            <div className={styles.side}>
              <DemandPanel demand={data.demand} t={t} loading={loading} onRetry={reload} />
              <ReportPanel report={data.report} t={t} loading={loading} onRetry={reload} />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Tile({ tile, t, locale, nowMs, loading, onRetry }) {
  const base = `adminhome.tile.${tile.key}`;
  const titleId = `tile-${tile.key}`;
  let body;
  if (loading) body = <LoadingState label={t('adminhome.loading')} lines={2} />;
  else if (tile.failed) body = <ErrorState title={t('adminhome.count_failed')} retryLabel={t('adminhome.retry')} onRetry={onRetry} />;
  else {
    let detail = null;
    if (tile.count === 0) detail = t('adminhome.nothing');
    else if (tile.key === 'moderation' && tile.detail) {
      const what = t(`adminhome.content.${tile.detail.type}`, { name: tile.detail.name ?? '—' });
      detail = oldestText(t, what, tile.oldest, nowMs);
    } else if (tile.key === 'verification' && tile.detail) detail = oldestText(t, tile.detail.name ?? '—', tile.oldest, nowMs);
    else if (tile.key === 'locations' && tile.detail) detail = t(`${base}.detail`, { name: locale === 'vi' ? tile.detail.name_vi : tile.detail.name_en });
    else if (tile.key === 'legal_rules' && tile.detail?.codes?.length) detail = t(`${base}.detail`, { codes: tile.detail.codes.join(', ') });
    body = (
      <>
        <p className={styles.count}>
          <span className={styles.number}>{tile.count}</span>
          <span>{t(`${base}.${tile.count === 1 ? 'unit_one' : 'unit_other'}`)}</span>
        </p>
        {detail ? <p className={styles.detail}>{detail}</p> : null}
      </>
    );
  }
  return (
    <Panel as="section" aria-labelledby={titleId} className={styles.tile}>
      <div className={styles.tileHead}>
        <h2 id={titleId} className={styles.tileTitle}>{t(`${base}.title`)}</h2>
        <Badge tone={TEAM[tile.key] === 'vfda_legal' ? 'neutral' : 'info'} label={t(`adminhome.team.${TEAM[tile.key]}`)} />
      </div>
      {body}
      <Button variant="text" size="small" href={tile.href} className={styles.tileLink}>{t(`${base}.link`)}</Button>
    </Panel>
  );
}

function oldestText(t, name, oldest, nowMs) {
  if (!oldest) return null;
  const days = Math.floor((nowMs - Date.parse(oldest)) / DAY);
  return days >= 1 ? t('adminhome.oldest_days', { name, days }) : t('adminhome.oldest_today', { name });
}

function DemandPanel({ demand, t, loading, onRetry }) {
  if (!demand) return null;
  const period = quarterName(t, demand.period.start);
  const figure = (value, status, key) => (
    <div className={styles.figure}>
      <span className={value === null ? styles.notEnough : styles.number}>{value === null ? t(status === 'post_launch' ? 'demand.status.post_launch' : 'demand.status.not_enough_data') : value}</span>
      <span className={styles.muted}>{t(key)}</span>
    </div>
  );
  return (
    <Panel as="section" aria-labelledby="demand-title" tone="sage" className={styles.sidePanel}>
      <div className={styles.panelHead}>
        <h2 id="demand-title" className={styles.panelTitle}>{t('adminhome.demand.title', { period })}</h2>
        <Button variant="text" size="small" href={`/admin/demand?granularity=quarter&start=${demand.period.start}`}>{t('adminhome.demand.open')}</Button>
      </div>
      {loading ? <LoadingState label={t('adminhome.loading')} lines={2} />
        : demand.failed ? <ErrorState title={t('adminhome.demand.failed')} retryLabel={t('adminhome.retry')} onRetry={onRetry} />
          : (
            <div className={styles.figures}>
              {figure(demand.i1_total, demand.statuses.I1, 'adminhome.demand.i1')}
              {figure(demand.i2_countries, demand.statuses.I2, 'adminhome.demand.i2')}
              {figure(demand.i5_confirmed, demand.statuses.I5, 'adminhome.demand.i5')}
            </div>
          )}
      <p className={styles.muted}>{t('adminhome.demand.note', { start: dmy(demand.period.start), end: dmy(demand.period.end) })}</p>
    </Panel>
  );
}

function ReportPanel({ report, t, loading, onRetry }) {
  if (!report) return null;
  const period = quarterName(t, report.period.start);
  const href = `/admin/reports?start=${report.period.start}`;
  return (
    <Panel as="section" aria-labelledby="report-title" className={styles.sidePanel}>
      <div className={styles.panelHead}>
        <h2 id="report-title" className={styles.panelTitle}>{t('adminhome.report.title', { period })}</h2>
        {!loading && !report.failed ? <Badge tone={report.status === 'exported' ? 'success' : report.status === 'none' ? 'neutral' : 'info'}
          label={t(`adminhome.report.status.${report.status}`)} /> : null}
      </div>
      {loading ? <LoadingState label={t('adminhome.loading')} lines={2} />
        : report.failed ? <ErrorState title={t('adminhome.report.failed')} retryLabel={t('adminhome.retry')} onRetry={onRetry} />
          : (
            <>
              <p className={styles.detail}>{t(`adminhome.report.text.${report.status}`)}</p>
              <div>
                <Button variant="outline" href={href}>
                  {t(report.status === 'none' ? 'adminhome.report.prepare' : 'adminhome.report.open', { period })}
                </Button>
              </div>
            </>
          )}
    </Panel>
  );
}
