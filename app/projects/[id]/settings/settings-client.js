'use client';
// SC-13, in the order of docs/screens/screen-spec-SC-13.md: sidebar (#2) → title and role (#3) → project details
// (#4–#10, stage select per the H2 decision) → segment, read-only here (#11–#15 are M1 US-3) → members and
// invitations (#16–#22) → archive (#23–#24, confirmation in a dialog). No delete anywhere (SR-275). Every text from
// lib/i18n. Light v4 (E3 batch 2, G-PROJ): app/components/ui/ and projects.module.css.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '../../../../lib/i18n/client.js';
import { formatDate, formatTime } from '../../../../lib/i18n/format.js';
import { LOGLINE_MAX, INVITE_PERMISSIONS } from '../../../../lib/projects/input.js';
import { ProjectWorkspace } from '../project-nav.js';
import { canEdit, canInvite, showArchive, stageOptions, isAlone, memberLine } from './settings-view.js';
import PageHeader from '../../../components/ui/page-header.js';
import Panel from '../../../components/ui/panel.js';
import Notice from '../../../components/ui/notice.js';
import Button from '../../../components/ui/button.js';
import Badge from '../../../components/ui/badge.js';
import TextField from '../../../components/ui/text-field.js';
import TextArea from '../../../components/ui/text-area.js';
import Select from '../../../components/ui/select.js';
import DataTable from '../../../components/ui/data-table.js';
import Dialog from '../../../components/ui/dialog.js';
import styles from '../../projects.module.css';

async function send(url, method, body) {
  const res = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
  return { res, body: res ? await res.json().catch(() => ({})) : {} };
}

function Details({ project, today, onSaved }) {
  const t = useT();
  const editable = canEdit(project);
  const initial = { project_name: project.project_name, shoot_date: project.shoot_date || '', logline: project.logline || '', stage: project.stage };
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(project.updated_at);
  const [busy, setBusy] = useState(false);
  const changed = Object.keys(form).filter(k => form[k] !== saved[k]);
  const set = (name) => (e) => setForm(f => ({ ...f, [name]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    if (!changed.length || busy) return;
    setBusy(true);
    setErrors({});
    setNotice(null);
    const fields = Object.fromEntries(changed.map(k => [k, k === 'shoot_date' && !form[k] ? null : form[k]]));
    const { res, body } = await send(`/api/projects/${project.project_id}`, 'PATCH', fields);
    setBusy(false);
    if (res?.ok) {
      setSaved(form);
      setUpdatedAt(body.updated_at);
      setNotice({ ok: true, key: 'settings.saved' });
      onSaved();
    } else if (res?.status === 422 && body.fields) setErrors(body.fields);
    else if (body.error === 'NAME_TAKEN') setErrors({ project_name: 'projects.error.name_taken' });
    else setNotice({ ok: false, key: 'settings.save_failed' }); // changes kept in the form
  }
  const error = (name) => (errors[name] ? t(errors[name]) : undefined);
  const stages = stageOptions(project);

  return (
    <Panel aria-labelledby="details" className={styles.stack}>
      <h2 id="details" className={styles.panelTitle}>{t('settings.details.title')}</h2>
      {editable ? null : <Notice tone="info">{t(project.stage === 'archived' ? 'settings.archived_read_only' : 'settings.read_only')}</Notice>}
      {notice ? <Notice tone={notice.ok ? 'success' : 'danger'} role={notice.ok ? 'status' : 'alert'}>{t(notice.key)}</Notice> : null}
      <form onSubmit={save} noValidate className={styles.stack}>
        <TextField id="project_name" label={t('projects.field.name')} value={form.project_name} onChange={set('project_name')} maxLength={200} readOnly={!editable} error={error('project_name')} />
        <div className={styles.stackTight}>
          <span className={styles.legend}>{t('projects.field.format')}</span>
          <p className={styles.readValue}>{t(`projects.format.${project.format}`)}</p>
          <p className={styles.small}>{t('settings.field.format_note')}</p>
        </div>
        <TextField id="shoot_date" type="date" min={today} label={t('projects.field.shoot_date')} value={form.shoot_date} onChange={set('shoot_date')} readOnly={!editable} error={error('shoot_date')} />
        <TextArea id="logline" rows={3} maxLength={LOGLINE_MAX} label={t('projects.field.logline')} value={form.logline} onChange={set('logline')} readOnly={!editable}
          counter={t('settings.logline_count', { count: form.logline.length })} error={error('logline')} />
        {stages.length ? (
          <Select id="stage" label={t('settings.field.stage')} value={form.stage} onChange={set('stage')} error={error('stage')}
            options={stages.map(s => ({ value: s, label: t(`projects.stage.${s}`) }))} />
        ) : (
          <div className={styles.stackTight}>
            <span className={styles.legend}>{t('settings.field.stage')}</span>
            <p id="stage" className={styles.readValue}>{t(`projects.stage.${project.stage}`)}</p>
          </div>
        )}
        {editable ? (
          <div className={styles.actions}>
            <Button type="submit" disabled={!changed.length || busy} busy={busy}>{busy ? t('settings.saving') : t('settings.save')}</Button>
            {updatedAt ? <span className={styles.small}>{t('settings.last_saved', { time: `${formatDate(updatedAt)} ${formatTime(updatedAt)}` })}</span> : null}
          </div>
        ) : null}
      </form>
    </Panel>
  );
}

function Members({ project, userId }) {
  const t = useT();
  const [members, setMembers] = useState(project.members);
  const [form, setForm] = useState({ invitee_email: '', permission: 'edit' });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  async function invite(e) {
    e.preventDefault();
    if (busy || !form.invitee_email.trim()) return;
    setBusy(true);
    setErrors({});
    setNotice(null);
    const { res, body } = await send(`/api/projects/${project.project_id}/invitations`, 'POST', form);
    setBusy(false);
    if (res?.status === 201) {
      const email = form.invitee_email.trim().toLowerCase();
      setMembers(list => [...list, { member_id: body.member_id, invitee_email: email, permission: form.permission, invite_status: 'pending', full_name: null }]);
      setNotice({ ok: true, text: t('settings.invite.sent', { email }) });
      setForm({ invitee_email: '', permission: 'edit' });
    } else if (res?.status === 422 && body.fields) setErrors(body.fields);
    else if (body.error === 'ALREADY_INVITED') setErrors({ invitee_email: 'settings.error.already_invited' });
    else setNotice({ ok: false, text: t('settings.invite.failed') });
  }

  const rows = members.map((m) => ({ ...m, line: memberLine(m) }));
  const columns = [
    {
      key: 'member', label: t('settings.members.col_member'),
      render: ({ line, user_id: id }) => (
        <span className={styles.memberName}>
          <span>
            {line.name ? (line.name.startsWith('settings.') ? t(line.name) : line.name) : (line.email || t('settings.members.hidden_email'))}
            {id === userId ? ` ${t('settings.members.you')}` : ''}
          </span>
          {line.name && line.email ? <span className={styles.small}>{line.email}</span> : null}
        </span>
      )
    },
    { key: 'permission', label: t('settings.invite.permission'), render: ({ line }) => <Badge tone="info" label={t(line.role)} /> },
    {
      key: 'status', label: t('settings.members.col_status'),
      render: ({ line }) => <Badge tone={line.status.endsWith('pending') ? 'warning' : 'success'} label={t(line.status)} />
    }
  ];

  return (
    <Panel aria-labelledby="members" className={styles.stack}>
      <h2 id="members" className={styles.panelTitle}>{t('settings.members.title')}</h2>
      {notice ? <Notice tone={notice.ok ? 'success' : 'danger'} role={notice.ok ? 'status' : 'alert'}>{notice.text}</Notice> : null}
      <DataTable columns={columns} rows={rows} rowKey="member_id" caption={t('settings.members.title')} captionHidden />
      {isAlone(members) ? <p className={styles.muted}>{t('settings.members.alone')}</p> : null}
      {canInvite(project) ? (
        <form onSubmit={invite} noValidate className={styles.inviteRow}>
          <TextField id="invitee_email" type="email" maxLength={254} label={t('settings.invite.email')} value={form.invitee_email}
            onChange={e => setForm(f => ({ ...f, invitee_email: e.target.value }))} error={errors.invitee_email ? t(errors.invitee_email) : undefined} />
          <Select id="permission" label={t('settings.invite.permission')} value={form.permission} onChange={e => setForm(f => ({ ...f, permission: e.target.value }))}
            options={INVITE_PERMISSIONS.map(p => ({ value: p, label: t(`projects.permission.${p}`) }))} />
          <Button type="submit" disabled={busy || !form.invitee_email.trim()} busy={busy}>{t('settings.invite.send')}</Button>
        </form>
      ) : null}
    </Panel>
  );
}

function Archive({ project }) {
  const t = useT();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!showArchive(project)) return null;
  async function archive() {
    setFailed(false);
    setBusy(true);
    const { res } = await send(`/api/projects/${project.project_id}/archive`, 'POST');
    setBusy(false);
    setConfirming(false);
    if (res?.ok) router.push(`/projects?stage=archived&archived=${encodeURIComponent(project.project_name)}`);
    else setFailed(true);
  }
  return (
    <Panel aria-labelledby="archive" className={`${styles.stack} ${styles.dangerZone}`}>
      <h2 id="archive" className={styles.panelTitle}>{t('settings.archive.title')}</h2>
      <p className={styles.text}>{t('settings.archive.text')}</p>
      {failed ? <Notice tone="danger" role="alert">{t('settings.archive.failed')}</Notice> : null}
      <div className={styles.actions}>
        <Button variant="outline" onClick={() => setConfirming(true)}>{t('settings.archive.button')}</Button>
      </div>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={archive}
        busy={busy}
        title={t('settings.archive.title')}
        confirmLabel={t('settings.archive.ok')}
        cancelLabel={t('settings.archive.cancel')}
        tone="danger"
      >
        <p className={styles.text}>{t('settings.archive.confirm', { name: project.project_name })}</p>
      </Dialog>
    </Panel>
  );
}

export default function SettingsClient({ project, userId, today }) {
  const t = useT();
  const router = useRouter();
  return (
    <ProjectWorkspace t={t} projectId={project.project_id} current="settings" project={project}>
      <PageHeader
        eyebrow={t('settings.title')}
        title={project.project_name}
        lead={t('settings.role', { role: t(`projects.permission.${project.permission}`) })}
      />
      <div className={styles.settingsGrid}>
        <Details project={project} today={today} onSaved={() => router.refresh()} />
        <div className={styles.stack}>
          <Panel aria-labelledby="segment" tone="sage" className={styles.stackTight}>
            <h2 id="segment" className={styles.panelTitle}>{t('settings.field.segment', { letter: project.segment })}</h2>
            <p className={styles.text}>{t(`router.segment.${project.segment}`)}</p>
            <p className={styles.small}>{t('settings.field.segment_note')}</p>
          </Panel>
          <Archive project={project} />
        </div>
      </div>
      <Members project={project} userId={userId} />
    </ProjectWorkspace>
  );
}
