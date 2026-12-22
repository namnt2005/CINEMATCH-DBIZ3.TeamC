'use client';
// SC-40 in the order of docs/screens/screen-spec-SC-40.md: title and period (#3), steps (#4), Draft commentary (#5)
// with a confirmation before drafting again, the VI and EN commentaries with autosave (#6–#7), reference chips (#8),
// the model-draft notice (#9), Figures used (#10), the reread by the current user (#11, research OQ 1 replaces the
// dropdown), Export (#12) closed with its reasons (#13). Only app/components/ui/ and tokens; every text from lib/i18n
// (FR-006, FR-007, BR-004, SR-401–SR-405).
import { useEffect, useRef, useState } from 'react';
import { useT } from '../../../lib/i18n/client.js';
import { formatDate, formatTime } from '../../../lib/i18n/format.js';
import { demandView } from '../../../lib/demand/view.js';
import { reportSteps, exportBlockers } from '../../../lib/reports/view.js';
import PageHeader from '../../components/ui/page-header.js';
import Select from '../../components/ui/select.js';
import Stepper from '../../components/ui/stepper.js';
import Button from '../../components/ui/button.js';
import Dialog from '../../components/ui/dialog.js';
import TextArea from '../../components/ui/text-area.js';
import Chip from '../../components/ui/chip.js';
import Notice from '../../components/ui/notice.js';
import Panel from '../../components/ui/panel.js';
import EmptyState from '../../components/ui/empty-state.js';
import LoadingState from '../../components/ui/loading-state.js';
import ErrorState from '../../components/ui/error-state.js';
import { useItemLabel } from '../demand/labels.js';
import styles from './reports.module.css';

const dmy = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
const when = (v) => (v ? `${formatDate(v)} ${formatTime(v)}` : '');
const quarterNo = (start) => Math.floor((Number(start.slice(5, 7)) - 1) / 3) + 1;
const TAGS = /\[(I[1-6])\]/g;

/** The last eight quarters that have started, newest first. */
function quarterStarts() {
  const today = new Date(Date.now() + 7 * 3600e3);
  const y = today.getUTCFullYear();
  const q0 = today.getUTCMonth() - (today.getUTCMonth() % 3);
  return Array.from({ length: 8 }, (_, i) => {
    const d = new Date(Date.UTC(y, q0 - 3 * i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01`;
  });
}

async function api(url, method = 'GET', body) {
  const res = await fetch(url, { method, cache: 'no-store', headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { ok: res.ok, status: res.status, data };
}

export default function ReportsClient({ initial, period }) {
  const t = useT();
  const itemLabel = useItemLabel();
  const [report, setReport] = useState(initial);
  const [state, setState] = useState(initial ? 'ready' : 'failed');
  const [texts, setTexts] = useState({ narrative_vi: initial?.narrative_vi ?? '', narrative_en: initial?.narrative_en ?? '' });
  const [save, setSave] = useState('idle');
  const [busy, setBusy] = useState(null);
  const [drafted, setDrafted] = useState(null);
  const [notice, setNotice] = useState(null);
  const [exported, setExported] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [highlight, setHighlight] = useState(null);
  const timer = useRef(null);
  const pending = useRef({});

  const periodName = t('demand.period.quarter', { q: quarterNo(period.start), year: period.start.slice(0, 4) });

  async function reload(id = report?.report_id) {
    const res = id ? await api(`/api/admin/reports/${id}`) : await api(`/api/admin/reports?start=${period.start}`);
    if (!res.ok) { setState('failed'); return null; }
    setReport(res.data);
    setState('ready');
    return res.data;
  }

  async function prepare() {
    setBusy('prepare');
    setNotice(null);
    const res = await api('/api/admin/reports', 'POST', { start: period.start });
    setBusy(null);
    if (res.status === 409 && res.data?.error === 'NO_DATA') { setNotice({ tone: 'warning', title: t('reports.no_data') }); return; }
    if (!res.ok) { setNotice({ tone: 'danger', title: t('reports.error.action') }); return; }
    const fresh = await reload(res.data.report_id);
    if (fresh) setTexts({ narrative_vi: fresh.narrative_vi, narrative_en: fresh.narrative_en });
  }

  function onText(key, value) {
    setTexts((prev) => ({ ...prev, [key]: value }));
    pending.current = { ...pending.current, [key]: value };
    setSave('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
  }
  async function flush() {
    const body = pending.current;
    pending.current = {};
    if (!Object.keys(body).length || !report) return;
    const res = await api(`/api/admin/reports/${report.report_id}`, 'PATCH', body);
    if (!res.ok) { setSave('failed'); return; }
    setReport((prev) => ({ ...prev, status: res.data.status, reread_by: res.data.reread_by, reread_by_name: res.data.reread_by ? prev.reread_by_name : null,
      exported_at: res.data.reread_by ? prev.exported_at : null, unreferenced: res.data.unreferenced, ...body }));
    setSave('saved');
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  async function draft() {
    setConfirm(false);
    clearTimeout(timer.current);
    await flush();
    setBusy('draft');
    setNotice(null);
    const res = await api(`/api/admin/reports/${report.report_id}/draft`, 'POST');
    setBusy(null);
    if (!res.ok) { setNotice({ tone: 'danger', title: t('reports.error.action') }); return; }
    if (res.data.method === 'none') { setNotice({ tone: 'warning', title: t('reports.draft_unavailable') }); return; }
    setDrafted({ method: res.data.method, at: new Date().toISOString() });
    setTexts({ narrative_vi: res.data.narrative_vi, narrative_en: res.data.narrative_en });
    await reload();
  }

  async function reread() {
    clearTimeout(timer.current);
    await flush();
    setBusy('reread');
    const res = await api(`/api/admin/reports/${report.report_id}/reread`, 'POST');
    setBusy(null);
    if (!res.ok) { setNotice({ tone: 'danger', title: res.data?.message || t('reports.error.action') }); return; }
    await reload();
  }

  async function exportPdf() {
    clearTimeout(timer.current);
    await flush();
    setBusy('export');
    setNotice(null);
    const res = await api(`/api/admin/reports/${report.report_id}/export`, 'POST');
    setBusy(null);
    if (!res.ok) {
      const key = res.data?.error === 'REREAD_REQUIRED' ? 'reports.blocker.REREAD_REQUIRED' : 'reports.error.action';
      setNotice({ tone: 'danger', title: res.status === 422 ? t('reports.api.validation_error') : t(key) });
      await reload();
      return;
    }
    setExported(res.data);
    await reload();
  }

  const hasText = Boolean(texts.narrative_vi.trim() || texts.narrative_en.trim());
  const headerAction = report?.exists ? (
    <Button variant={hasText ? 'outline' : 'primary'} busy={busy === 'draft'} onClick={() => (hasText ? setConfirm(true) : draft())}>
      {hasText ? t('reports.draft_again') : t('reports.draft')}
    </Button>
  ) : null;
  const header = (
    <PageHeader eyebrow={t('moderation.eyebrow')} title={t('reports.title', { period: periodName })}
      lead={t('reports.lead', { start: dmy(period.start), end: dmy(period.end) })} actions={headerAction} />
  );
  const picker = (
    <Select label={t('reports.period')} className={styles.picker} value={period.start}
      onChange={(e) => { window.location.assign(`/admin/reports?start=${e.target.value}`); }}
      options={quarterStarts().map(s => ({ value: s, label: t('demand.period.quarter', { q: quarterNo(s), year: s.slice(0, 4) }) }))} />
  );

  if (state === 'failed') {
    return <div className={styles.page}>{header}<ErrorState title={t('reports.error.load')} retryLabel={t('reports.retry')} onRetry={() => reload()} /></div>;
  }
  if (!report?.exists) {
    return (
      <div className={styles.page}>
        {header}
        {picker}
        {notice ? <Notice tone={notice.tone} title={notice.title} role="status" /> : null}
        <EmptyState title={t('reports.none.title')} text={t('reports.none.text', { period: periodName })}
          action={<Button onClick={prepare} busy={busy === 'prepare'}>{t('reports.prepare')}</Button>} />
      </div>
    );
  }

  const current = { ...report, ...texts };
  const steps = reportSteps(current);
  const firstOpen = steps.findIndex(s => !s.done);
  const blockers = exportBlockers(current, report.unreferenced || []);
  const panels = demandView({ indicators: report.indicators }).panels;
  const tags = [...new Set([...`${texts.narrative_vi} ${texts.narrative_en}`.matchAll(TAGS)].map(m => m[1]))].sort();
  const summary = (ind, panel) => {
    if (ind.status === 'legacy') return t('reports.legacy_value', { value: ind.legacy_value });
    if (ind.status !== 'ok') return t(panel.status_key ?? 'demand.status.not_enough_data');
    if (ind.id === 'I5') return panel.table.rows.map(r => `${r.value}${typeof r.pct === 'number' ? ` (${t('demand.pct_value', { pct: r.pct })})` : ''}`).join(' → ');
    return panel.table.rows.slice(0, ind.id === 'I3' ? 2 : 3).map(r => `${itemLabel(r)} ${r.value}`).join(' · ');
  };

  return (
    <div className={styles.page}>
      {header}
      {picker}
      <Stepper label={t('reports.steps')} className={styles.steps}
        stateLabels={{ done: t('reports.step_state.done'), current: t('reports.step_state.current'), todo: t('reports.step_state.todo') }}
        steps={steps.map((s, i) => ({ label: t(`reports.step.${s.key}`), state: s.done ? 'done' : i === firstOpen ? 'current' : 'todo' }))} />

      {busy === 'draft' ? <LoadingState label={t('reports.drafting')} lines={3} /> : null}
      {drafted ? <Notice tone="warning" title={t(`reports.drafted.${drafted.method}`, { time: when(drafted.at) })} /> : null}
      {notice ? <Notice tone={notice.tone} title={notice.title} role="status" /> : null}
      {exported ? (
        <Notice tone="success" role="status" title={t('reports.exported', { file: exported.file_name })}
          action={<Button variant="outline" size="small" href={exported.url}>{t('reports.download')}</Button>} />
      ) : null}

      <div className={styles.layout}>
        <div className={styles.main}>
          <div className={styles.editors}>
            <TextArea label={t('reports.narrative_vi')} rows={12} value={texts.narrative_vi} lang="vi" hint={t('reports.narrative_hint')}
              onChange={(e) => onText('narrative_vi', e.target.value)} disabled={busy === 'draft'} />
            <TextArea label={t('reports.narrative_en')} rows={12} value={texts.narrative_en} lang="en" hint={t('reports.narrative_hint')}
              onChange={(e) => onText('narrative_en', e.target.value)} disabled={busy === 'draft'} />
          </div>
          <p className={styles.saveState} role="status">
            {save === 'saving' ? t('reports.saving') : save === 'saved' ? t('reports.saved') : save === 'failed' ? t('reports.save_failed') : ''}
          </p>
          <div className={styles.refs}>
            <p className={styles.refsTitle}>{t('reports.refs')}</p>
            <div className={styles.chips}>
              {tags.map(tag => <Chip key={tag} label={tag} selected={highlight === tag} onClick={() => setHighlight(highlight === tag ? null : tag)} />)}
            </div>
            <p className={styles.muted}>{t('reports.refs_hint')}</p>
          </div>
          {(report.unreferenced || []).length ? (
            <Notice tone="warning" title={t('reports.unreferenced')}>
              <ul className={styles.list}>
                {report.unreferenced.map((u, i) => (
                  <li key={`${u.lang}-${u.number}-${i}`}>{t('reports.unreferenced_item', { number: u.number, lang: u.lang === 'vi' ? 'VI' : 'EN',
                    reason: u.tag ? t('reports.unreferenced_tag', { tag: u.tag }) : t('reports.unreferenced_none') })}</li>
                ))}
              </ul>
            </Notice>
          ) : null}
        </div>

        <div className={styles.side}>
          <Panel as="section" aria-labelledby="figures-title" className={styles.figures}>
            <div className={styles.sideHead}>
              <h2 id="figures-title" className={styles.sideTitle}>{t('reports.figures')}</h2>
              <Button variant="text" size="small" href={`/admin/demand?granularity=quarter&start=${period.start}`}>{t('reports.open_demand')}</Button>
            </div>
            <ul className={styles.figureList}>
              {report.indicators.map((ind, i) => (
                <li key={ind.id} className={highlight === ind.id ? styles.figureOn : styles.figure}>
                  <span className={styles.ref}>{ind.id}</span>
                  <span className={styles.figureText}>
                    <span className={styles.figureName}>{t(`demand.indicator.${ind.id}`)}</span>
                    <span className={styles.muted}>{summary(ind, panels[i])}</span>
                  </span>
                  <span className={styles.n}>{t('demand.sample', { n: ind.sample_size })}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel as="section" aria-labelledby="reread-title" className={styles.gate}>
            <h2 id="reread-title" className={styles.sideTitle}>{t('reports.reread')}</h2>
            {report.reread_by ? (
              <p className={styles.done}>{report.reread_at
                ? t('reports.reread_done', { name: report.reread_by_name ?? '—', time: when(report.reread_at) })
                : t('reports.reread_done_name', { name: report.reread_by_name ?? '—' })}</p>
            ) : (
              <>
                <Button variant="outline" fullWidth busy={busy === 'reread'} disabled={!hasText || save === 'saving'} onClick={reread}>{t('reports.reread_button')}</Button>
                <p className={styles.muted}>{t('reports.reread_hint')}</p>
              </>
            )}
            <Button fullWidth busy={busy === 'export'} disabled={blockers.length > 0 || save === 'saving'} onClick={exportPdf}>
              {busy === 'export' ? t('reports.exporting') : t('reports.export')}
            </Button>
            {blockers.length ? (
              <ul className={styles.blockers}>
                {blockers.map(b => <li key={b}>{t(`reports.blocker.${b}`)}</li>)}
              </ul>
            ) : null}
            {report.exported_at && !exported ? <p className={styles.muted}>{t('reports.exported_before', { time: when(report.exported_at) })}</p> : null}
            <p className={styles.muted}>{t('reports.send_note')}</p>
          </Panel>
        </div>
      </div>

      <Dialog open={confirm} onClose={() => setConfirm(false)} onConfirm={draft} title={t('reports.draft_again_title')}
        confirmLabel={t('reports.draft_again_confirm')} cancelLabel={t('reports.cancel')}>
        <p>{t('reports.draft_again_text')}</p>
      </Dialog>
    </div>
  );
}
