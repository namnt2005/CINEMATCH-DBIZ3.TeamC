'use client';
// SC-10 My projects, in the order of docs/screens/screen-spec-SC-10.md: title + New project (#2) → stage tabs
// with counts (#3) → cards (#4–#7) → Create new project panel (#8–#16, SC-11 at ?new=1); then Empty, Error and
// Success states. The Invitations block (plan D3) sits above the cards. Every text from lib/i18n; numbers from the
// view (BR-001). Light v4 (E3 batch 2, G-PROJ): app/components/ui/ and projects.module.css.
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useT } from '../../lib/i18n/client.js';
import { FORMATS, SEGMENTS, CREW_BANDS } from '../../lib/projects/input.js';
import { nextStepText } from '../../lib/readiness/next-steps.js';
import { panelFromQuery, canCreate, shootLine, tabs, readinessLabel } from './projects-view.js';
import PageHeader from '../components/ui/page-header.js';
import Button from '../components/ui/button.js';
import Panel from '../components/ui/panel.js';
import Notice from '../components/ui/notice.js';
import Tabs, { TabPanel } from '../components/ui/tabs.js';
import EmptyState from '../components/ui/empty-state.js';
import ErrorState from '../components/ui/error-state.js';
import ReadinessGauge from '../components/ui/readiness-gauge.js';
import TextField from '../components/ui/text-field.js';
import Select from '../components/ui/select.js';
import Checkbox from '../components/ui/checkbox.js';
import FormRow from '../components/ui/form-row.js';
import Dialog from '../components/ui/dialog.js';
import Badge from '../components/ui/badge.js';
import styles from './projects.module.css';

const EMPTY_FORM = { project_name: '', format: '', segment: '', shoot_date: '', shoot_days_vn: '', crew_size_band: '', provinces: [], logline: '' };

/** SC-10 #7: the card's one next step, the first open action of the view, as a sentence. */
function cardNextStep(t, project, documentTypes, locale) {
  const code = project.next_action_primary;
  if (!code) return null;
  if (code === 'done') return t('dashboard.next.done');
  const gauge = code.split('.')[0];
  return nextStepText(t, gauge, { ...project, [`${gauge}_action`]: code }, documentTypes, locale);
}

function Card({ project, today, documentTypes }) {
  const t = useT();
  const locale = useLocale();
  const value = readinessLabel(project.readiness_total);
  const date = shootLine(project.shoot_date, today);
  const next = cardNextStep(t, project, documentTypes, locale);
  return (
    <a href={`/projects/${project.project_id}`} className={styles.card}>
      <span className={styles.stackTight}>
        <span className={styles.cardName}>{project.project_name}</span>
        <span className={styles.small}>
          {t(`projects.format.${project.format}`)} · {t('router.segment_label', { letter: project.segment })}
        </span>
      </span>
      {project.stage === 'archived' ? <Badge tone="neutral" label={t('projects.card.archived')} className={styles.badgeStart} /> : null}
      <ReadinessGauge
        label={t('dashboard.overall')}
        value={value}
        notCalculatedText={t('dashboard.not_reported')}
        tone="neutral"
      />
      <span className={styles.small}>{t(date.key, date.vars)}</span>
      {next ? <span className={styles.cardNext}><strong>{t('projects.card.next')}</strong> {next}</span> : null}
    </a>
  );
}

function Invitations({ invitations, onAccepted }) {
  const t = useT();
  const [busy, setBusy] = useState(null);
  const [failed, setFailed] = useState(false);
  if (!invitations.length) return null;
  async function accept(invitation) {
    setBusy(invitation.member_id);
    setFailed(false);
    const res = await fetch(`/api/invitations/${invitation.member_id}/accept`, { method: 'POST' }).catch(() => null);
    setBusy(null);
    if (res?.ok) onAccepted(invitation);
    else setFailed(true);
  }
  return (
    <Panel tone="sand" aria-labelledby="invitations" className={styles.invitations}>
      <h2 id="invitations" className={styles.panelTitle}>{t('projects.invitations.title')}</h2>
      {failed ? <Notice tone="danger" role="alert">{t('projects.invitations.failed')}</Notice> : null}
      <ul className={styles.plainList}>
        {invitations.map(inv => (
          <li key={inv.member_id} className={styles.invitation}>
            <span>{t('projects.invitations.line', { project: inv.project_name, permission: t(`projects.permission.${inv.permission}`) })}</span>
            <Button size="small" busy={busy === inv.member_id} disabled={busy === inv.member_id} onClick={() => accept(inv)}>{t('projects.invitations.accept')}</Button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function CreatePanel({ initialSegment, provinces, onClose }) {
  const t = useT();
  const router = useRouter();
  const [form, setForm] = useState({ ...EMPTY_FORM, segment: initialSegment });
  const [errors, setErrors] = useState({});
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const set = (name) => (e) => setForm(f => ({ ...f, [name]: e.target.value }));
  const touched = Object.entries(form).some(([k, v]) => (Array.isArray(v) ? v.length > 0 : Boolean(v)) && !(k === 'segment' && v === initialSegment));
  const ready = canCreate(form) && !busy;

  function toggleProvince(id) {
    setForm(f => ({ ...f, provinces: f.provinces.includes(id) ? f.provinces.filter(p => p !== id) : [...f.provinces, id] }));
  }
  // SC-10 interaction 6: ask before closing when something was typed
  function cancel() {
    if (touched) setConfirming(true);
    else onClose();
  }
  async function submit(e) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setFailed(false);
    setErrors({});
    const res = await fetch('/api/projects', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(form) }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    if (res?.status === 201) {
      router.push(`/projects/${body.project_id}?created=1`);
      return;
    }
    setBusy(false);
    if (res?.status === 422 && body.fields) setErrors(body.fields);
    else if (body.error === 'NAME_TAKEN') setErrors({ project_name: 'projects.error.name_taken' });
    else if (body.error === 'NO_ORGANISATION') setErrors({ _: 'projects.error.no_organisation' });
    else setFailed(true); // SC-10 Error state: the input is kept
  }
  const error = (name) => (errors[name] ? t(errors[name]) : undefined);
  const optional = ` (${t('projects.field.optional')})`;

  return (
    <Panel aria-labelledby="create-project" className={styles.stack}>
      <div className={styles.row}>
        <h2 id="create-project" className={styles.panelTitle}>{t('projects.panel.title')}</h2>
        <Button variant="text" size="small" onClick={cancel}>{t('projects.panel.close')}</Button>
      </div>
      <p className={styles.muted}>{t('projects.panel.required_note')}</p>
      {failed ? <Notice tone="danger" role="alert">{t('projects.panel.failed')}</Notice> : null}
      {errors._ ? <Notice tone="danger" role="alert" action={<a href="/account" className={styles.link}>{t('header.account')}</a>}>{t(errors._)}</Notice> : null}
      <form onSubmit={submit} noValidate className={styles.stack}>
        <TextField id="project_name" label={t('projects.field.name')} value={form.project_name} onChange={set('project_name')} maxLength={200} required error={error('project_name')} />
        <FormRow columns={2}>
          <Select id="format" label={t('projects.field.format')} value={form.format} onChange={set('format')} required error={error('format')}
            placeholder={t('projects.field.choose')} options={FORMATS.map(f => ({ value: f, label: t(`projects.format.${f}`) }))} />
          <Select id="segment" label={t('projects.field.segment')} value={form.segment} onChange={set('segment')} required error={error('segment')}
            placeholder={t('projects.field.choose')}
            options={SEGMENTS.map(s => ({ value: s, label: `${t('router.segment_label', { letter: s })} — ${t(`router.segment.${s}`)}` }))} />
        </FormRow>
        <a href="/start" className={styles.link}>{t('projects.panel.redo_router')}</a>
        <FormRow columns={2}>
          <TextField id="shoot_date" type="date" label={`${t('projects.field.shoot_date')}${optional}`} value={form.shoot_date} onChange={set('shoot_date')} error={error('shoot_date')} />
          <TextField id="shoot_days_vn" type="number" min="1" max="365" step="1" label={`${t('projects.field.shoot_days')}${optional}`} value={form.shoot_days_vn} onChange={set('shoot_days_vn')} error={error('shoot_days_vn')} />
        </FormRow>
        <Select id="crew_size_band" label={`${t('projects.field.crew')}${optional}`} value={form.crew_size_band} onChange={set('crew_size_band')} error={error('crew_size_band')}
          placeholder={t('projects.field.choose')} options={CREW_BANDS.map(c => ({ value: c, label: t(`projects.crew.${c}`) }))} />
        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>{t('projects.field.provinces')} <span className={styles.optional}>({t('projects.field.optional')})</span></legend>
          <div className={styles.provinceBox}>
            {provinces.map(p => (
              <Checkbox key={p.province_id} label={p.name} checked={form.provinces.includes(p.province_id)} onChange={() => toggleProvince(p.province_id)} />
            ))}
          </div>
          {errors.provinces ? <Notice tone="danger" role="alert">{t(errors.provinces)}</Notice> : null}
        </fieldset>
        <div className={styles.actions}>
          <Button variant="outline" onClick={cancel}>{t('projects.panel.cancel')}</Button>
          <Button type="submit" disabled={!ready} busy={busy}>{busy ? t('projects.panel.creating') : t('projects.panel.create')}</Button>
        </div>
      </form>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => { setConfirming(false); onClose(); }}
        title={t('projects.panel.discard')}
        confirmLabel={t('projects.panel.discard_confirm')}
        cancelLabel={t('projects.panel.keep_editing')}
        tone="danger"
      />
    </Panel>
  );
}

export default function ProjectsClient({ initial, provinces, documentTypes, today }) {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const fromQuery = panelFromQuery(params);
  const [panelOpen, setPanelOpen] = useState(fromQuery.open);
  const [stage, setStage] = useState(params.get('stage') || null);
  const [invitations, setInvitations] = useState(initial?.invitations ?? []);
  const [notice, setNotice] = useState(params.get('archived') ? t('projects.archived_notice', { name: params.get('archived') }) : null);

  function openPanel() {
    setPanelOpen(true);
    const next = new URLSearchParams(params.toString());
    next.set('new', '1');
    window.history.replaceState(null, '', `/projects?${next}`);
  }
  function closePanel() {
    setPanelOpen(false);
    window.history.replaceState(null, '', '/projects');
  }
  function accepted(invitation) {
    setInvitations(list => list.filter(i => i.member_id !== invitation.member_id));
    setNotice(t('projects.invitations.accepted', { name: invitation.project_name }));
    router.refresh();
  }

  const header = <PageHeader title={t('projects.title')} actions={<Button onClick={openPanel}>{t('projects.new')}</Button>} />;
  const panel = panelOpen ? <CreatePanel initialSegment={fromQuery.segment} provinces={provinces} onClose={closePanel} /> : null;

  if (initial === null) {
    return (
      <main className={styles.page}>
        {header}
        <div className={`${styles.listLayout} ${panelOpen ? styles.listLayoutOpen : ''}`}>
          <ErrorState title={t('projects.load_failed')} onRetry={() => router.refresh()} retryLabel={t('projects.retry')} />
          {panel}
        </div>
      </main>
    );
  }

  const tabList = tabs(initial.counts, stage);
  const active = tabList.find(tab => tab.active).stage;
  const shown = initial.projects.filter(p => p.stage === active);
  const none = initial.projects.length === 0;

  return (
    <main className={styles.page}>
      {header}
      {notice ? <Notice tone="success" role="status">{notice}</Notice> : null}
      <Invitations invitations={invitations} onAccepted={accepted} />
      <div className={`${styles.listLayout} ${panelOpen ? styles.listLayoutOpen : ''}`}>
        <div className={styles.stack}>
          {none ? (
            <EmptyState title={t('projects.empty.title')} action={<Button onClick={openPanel}>{t('projects.empty.cta')}</Button>} />
          ) : (
            <div className={styles.tabsWrap}>
              <Tabs
                label={t('projects.tabs')}
                idPrefix="stage"
                value={active}
                onChange={setStage}
                items={tabList.map(tab => ({ id: tab.stage, label: t(`projects.tab.${tab.stage}`, { count: tab.count }) }))}
              />
              {tabList.map(tab => (
                <TabPanel key={tab.stage} id={tab.stage} value={active} idPrefix="stage">
                  {tab.stage !== active ? null : shown.length ? (
                    <ul className={styles.cards}>
                      {shown.map(p => <li key={p.project_id}><Card project={p} today={today} documentTypes={documentTypes} /></li>)}
                    </ul>
                  ) : <p className={`${styles.muted} ${styles.tabEmpty}`}>{t('projects.empty.tab')}</p>}
                </TabPanel>
              ))}
            </div>
          )}
        </div>
        {panel}
      </div>
    </main>
  );
}
