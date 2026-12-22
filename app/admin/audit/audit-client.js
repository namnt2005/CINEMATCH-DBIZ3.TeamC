'use client';
// SC-41 in the order of docs/screens/screen-spec-SC-41.md: append-only notice (#4), person (#5), action (#6), From (#7),
// To (#8), Search (#9), Clear filters (#10), count and active filters (#11), results newest first (#12) with the action
// code (#13) and the target link or plain text (#14), pages of 50 (#15). Read only (SR-411). Only app/components/ui/
// and tokens; every text from lib/i18n (FR-009, SR-413–SR-415).
import { useState } from 'react';
import { useLocale, useT } from '../../../lib/i18n/client.js';
import { formatDate, formatTime } from '../../../lib/i18n/format.js';
import Panel from '../../components/ui/panel.js';
import Notice from '../../components/ui/notice.js';
import FilterDropdown from '../../components/ui/filter-dropdown.js';
import TextField from '../../components/ui/text-field.js';
import Button from '../../components/ui/button.js';
import DataTable from '../../components/ui/data-table.js';
import EmptyState from '../../components/ui/empty-state.js';
import LoadingState from '../../components/ui/loading-state.js';
import ErrorState from '../../components/ui/error-state.js';
import styles from './audit.module.css';

const EMPTY = { admin_id: '', action: '', from: '', to: '' };

/** dd/mm/yyyy → yyyy-mm-dd; '' stays ''; anything else → null (invalid). */
export function toIsoDate(text) {
  const value = String(text || '').trim();
  if (!value) return '';
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
const shortId = (id) => (String(id).length > 12 ? `${String(id).slice(0, 4)}…${String(id).slice(-4)}` : String(id));

export default function AuditClient({ initial }) {
  const t = useT();
  const locale = useLocale();
  const [result, setResult] = useState(initial);
  const [state, setState] = useState(initial ? 'ready' : 'failed');
  const [form, setForm] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [dateError, setDateError] = useState(null);

  const people = result?.people ?? initial?.people ?? [];
  const actions = result?.actions ?? initial?.actions ?? [];
  const roleLabel = (role) => (role ? t(`audit.role.${role}`) : '');
  const personLabel = (p) => (p.former_member ? t('audit.former_member') : `${p.name ?? shortId(p.user_id)}${p.role ? ` · ${roleLabel(p.role)}` : ''}`);

  async function search(filters, page = 1) {
    const from = toIsoDate(filters.from);
    const to = toIsoDate(filters.to);
    if (from === null || to === null || (from && to && from > to)) { setDateError(t('audit.error.dates')); return; }
    setDateError(null);
    setState('loading');
    const qs = new URLSearchParams();
    if (filters.admin_id) qs.set('admin_id', filters.admin_id);
    if (filters.action) qs.set('action', filters.action);
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    if (page > 1) qs.set('page', String(page));
    const res = await fetch(`/api/admin/audit?${qs}`, { cache: 'no-store' }).catch(() => null);
    if (res?.status === 422) { setDateError(t('audit.error.dates')); setState('ready'); return; }
    const body = res?.ok ? await res.json().catch(() => null) : null;
    if (!body) { setState('failed'); return; }
    setResult(body);
    setApplied(filters);
    setState('ready');
  }

  function clear() {
    setForm(EMPTY);
    search(EMPTY);
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const activePerson = people.find(p => p.user_id === applied.admin_id);
  const activeFilters = [activePerson ? personLabel(activePerson) : null, applied.action || null,
    applied.from || applied.to ? `${applied.from || '…'}–${applied.to || '…'}` : null].filter(Boolean);

  const columns = [
    { key: 'time', label: t('audit.col.time'), render: (r) => `${formatDate(r.logged_at)} ${formatTime(r.logged_at)}` },
    { key: 'person', label: t('audit.col.person'), render: (r) => (r.former_member ? t('audit.former_member') : (
      <span className={styles.person}>{r.admin_name ?? shortId(r.admin_id)}{r.admin_role ? <span className={styles.muted}> · {roleLabel(r.admin_role)}</span> : null}</span>
    )) },
    { key: 'action', label: t('audit.col.action'), render: (r) => <code className={styles.code}>{r.action}</code> },
    { key: 'target', label: t('audit.col.target'), render: (r) => {
      const label = r.target_label ? (locale === 'vi' ? r.target_label.vi : r.target_label.en) : shortId(r.target_id);
      return r.target_href ? <a className={styles.link} href={r.target_href}>{label}</a> : <span>{label}</span>;
    } },
    { key: 'record', label: t('audit.col.record'), render: (r) => <span className={styles.muted} title={r.audit_log_id}>{shortId(r.audit_log_id)}</span> }
  ];

  const first = result && result.total ? (result.page - 1) * 50 + 1 : 0;
  const last = result ? Math.min(result.page * 50, result.total) : 0;

  return (
    <div className={styles.page}>
      <Notice tone="info" title={t('audit.append_only')} role="none" />

      <Panel as="form" className={styles.filters} aria-label={t('audit.filters')}
        onSubmit={(e) => { e.preventDefault(); search(form); }}>
        <div className={styles.fields}>
          <FilterDropdown className={`${styles.wide} ${styles.personField}`} label={t('audit.filter.person')} value={form.admin_id} onChange={set('admin_id')}
            options={[{ value: '', label: t('audit.filter.everyone') }, ...people.map(p => ({ value: p.user_id, label: personLabel(p) }))]} />
          <FilterDropdown className={styles.wide} label={t('audit.filter.action')} value={form.action} onChange={set('action')}
            options={[{ value: '', label: t('audit.filter.all_actions') }, ...actions.map(a => ({ value: a, label: a }))]} />
          <TextField label={t('audit.filter.from')} value={form.from} onChange={set('from')} hint={t('audit.filter.date_hint')}
            inputMode="numeric" autoComplete="off" error={dateError ?? undefined} />
          <TextField label={t('audit.filter.to')} value={form.to} onChange={set('to')} hint={t('audit.filter.date_hint')}
            inputMode="numeric" autoComplete="off" />
        </div>
        <div className={styles.actions}>
          <Button type="submit" busy={state === 'loading'}>{t('audit.search')}</Button>
          <Button variant="text" type="button" onClick={clear}>{t('audit.clear')}</Button>
        </div>
      </Panel>

      {state === 'loading' ? <LoadingState label={t('audit.loading')} lines={5} /> : null}
      {state === 'failed' ? <ErrorState title={t('audit.error.search')} onRetry={() => search(applied)} retryLabel={t('audit.retry')} /> : null}
      {state === 'ready' && result ? (
        result.total === 0 ? (
          <EmptyState title={t('audit.empty')} action={<Button variant="text" onClick={clear}>{t('audit.clear')}</Button>} />
        ) : (
          <section className={styles.results} aria-label={t('audit.results')}>
            <div className={styles.summary}>
              <p className={styles.count}>{[t('audit.count', { count: result.total }), ...activeFilters].join(' · ')}</p>
              <p className={styles.muted}>{t('audit.sorted')}</p>
            </div>
            <DataTable columns={columns} rows={result.entries} rowKey="audit_log_id" caption={t('audit.caption')} captionHidden />
            <nav className={styles.pager} aria-label={t('audit.pages')}>
              <p className={styles.muted}>{t('audit.showing', { first, last, total: result.total })}</p>
              <div className={styles.pagerButtons}>
                <Button variant="outline" size="small" disabled={result.page <= 1} onClick={() => search(applied, result.page - 1)}>{t('audit.previous')}</Button>
                <Button variant="outline" size="small" disabled={result.page >= result.pages} onClick={() => search(applied, result.page + 1)}>{t('audit.next')}</Button>
              </div>
            </nav>
          </section>
        )
      ) : null}
    </div>
  );
}
