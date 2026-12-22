'use client';
// SC-23 in the order of docs/screens/screen-spec-SC-23.md: breadcrumb (#2), recipient summary (#3), project (#4–#5),
// services with the organisation's own first (#6), note with its counter (#7), Article 13 notice (#8), what happens
// next (#9), Send (#10) and Cancel (#11). Every text from lib/i18n; project= (X-05) is kept on every link.
import { useState } from 'react';
import { useT } from '../../../../lib/i18n/client.js';
import { orderedServices, noteCounter, canSend, showArt13Notice, NOTE_MAX } from '../../../requests/request-view.js';
import { withProject } from '../../project-param.js';
import Breadcrumb from '../../../components/ui/breadcrumb.js';
import PageHeader from '../../../components/ui/page-header.js';
import Panel from '../../../components/ui/panel.js';
import Badge from '../../../components/ui/badge.js';
import Button from '../../../components/ui/button.js';
import Select from '../../../components/ui/select.js';
import Checkbox from '../../../components/ui/checkbox.js';
import TextArea from '../../../components/ui/text-area.js';
import Notice from '../../../components/ui/notice.js';
import EmptyState from '../../../components/ui/empty-state.js';
import styles from '../../partners.module.css';

const STEP_KEYS = ['sent', 'viewed', 'accepted', 'nda', 'confirmed'];
const vnDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');

export default function RequestForm({ org, projects, initialProject = null, title }) {
  const t = useT();
  const preset = projects.some(p => p.project_id === initialProject) ? initialProject : projects[0]?.project_id ?? '';
  const [projectId, setProjectId] = useState(preset);
  const [services, setServices] = useState(org.service_groups.slice(0, 1));
  const [note, setNote] = useState('');
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const counter = noteCounter(note);
  const project = projects.find(p => p.project_id === projectId);
  const ready = canSend({ project_id: projectId, services, note });
  const toggle = (g) => setServices(list => (list.includes(g) ? list.filter(x => x !== g) : [...list, g]));
  const keep = (href) => withProject(href, initialProject);

  async function send(e) {
    e.preventDefault();
    if (!ready) return;
    setSending(true);
    setError(null);
    const res = await fetch('/api/requests', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ project_id: projectId, org_id: org.org_id, services, note }) }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setSending(false);
    if (res?.status === 201) window.location.assign(withProject(`/requests/${body.request_id}`, projectId));
    else setError(body.error ? `partners.api.${String(body.error).toLowerCase()}` : 'requests.failed');
  }

  return (
    <div className={styles.main}>
      <Breadcrumb label={t('ui.breadcrumb')} items={[
        { label: t('partners.profile.breadcrumb'), href: keep('/partners') },
        { label: org.org_name, href: keep(`/partners/${org.slug}`) },
        { label: t('partners.send_request') }
      ]} />
      <PageHeader title={title} />

      <Panel aria-labelledby="recipient">
        <div className={styles.stackTight}>
          <h2 id="recipient" className={styles.cardTitle}>{t('requests.form.to', { org: org.org_name })}</h2>
          <div className={styles.row}>
            {org.verified
              ? <Badge tone="success" label={`✓ ${org.verified_at ? t('partners.verified', { month: org.verified_at.slice(0, 7) }) : t('partners.verified_short')}`} />
              : <Badge tone="warning" label={t('partners.not_verified')} />}
          </div>
          <p className={styles.small}>{org.service_groups.map(g => t(`partners.group.${g}`)).join(' · ')}</p>
        </div>
      </Panel>

      {!org.active ? <Notice tone="danger" title={t('requests.form.inactive')} /> : projects.length === 0 ? (
        <EmptyState icon="film" title={t('requests.form.needs_project')} text={t('requests.form.no_project')}
          action={<Button href="/projects?new=1">{t('projects.new')}</Button>} />
      ) : (
        <Panel as="form" onSubmit={send} padding="large" aria-labelledby="request-form-title">
          <div className={styles.stack}>
            <h2 id="request-form-title" className="visually-hidden">{title}</h2>
            <Select label={t('requests.form.project')} value={projectId} onChange={e => setProjectId(e.target.value)}
              options={projects.map(p => ({ value: p.project_id, label: p.project_name }))}
              hint={project ? t('requests.project_line', { project: project.project_name, date: vnDate(project.shoot_date) }) : undefined} />
            <fieldset className={styles.fieldset}>
              <legend className={styles.subTitle}>{t('requests.form.services')}</legend>
              <div className={styles.choices}>
                {orderedServices(org.service_groups).map(g => (
                  <Checkbox key={g} label={t(`partners.group.${g}`)} checked={services.includes(g)} onChange={() => toggle(g)} />
                ))}
              </div>
            </fieldset>
            <TextArea label={t('requests.form.note')} rows={4} value={note} maxLength={NOTE_MAX + 50} onChange={e => setNote(e.target.value)}
              counter={t('requests.form.counter', { length: counter.length, max: counter.max })}
              error={counter.over ? t('requests.error.note_long') : undefined} />
            {showArt13Notice(org) ? <Notice tone="warning" role="note">{t('requests.form.art13')}</Notice> : null}
            <Panel as="div" tone="sage">
              <div className={styles.stackTight}>
                <h3 className={styles.subTitle}>{t('requests.form.next')}</h3>
                <ol className={styles.steps}>{STEP_KEYS.map(k => <li key={k}>{t(`requests.step.${k}`)}</li>)}</ol>
                <p className={styles.small}>{t('requests.form.next_after')}</p>
              </div>
            </Panel>
            {error ? <Notice tone="danger" title={t(error)} /> : null}
            <div className={styles.actions}>
              <Button type="submit" disabled={!ready} busy={sending}>{t('requests.form.send')}</Button>
              <Button variant="outline" href={keep(`/partners/${org.slug}`)}>{t('requests.form.cancel')}</Button>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
