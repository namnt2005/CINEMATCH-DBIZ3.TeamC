'use client';
// SC-32 Provincial notices — member side, in the order of docs/screens/screen-spec-SC-32.md: sidebar (#2), title and
// purpose (#3), one card per province with the 4-step progress, reply and next action (#4–#7, #10), the letter
// preview (#8–#9), *+ Add province* (#11) and the permit note (#12); then Empty, Error and Success. The system never
// sends a notice (M7 BR-001): the crew downloads the approved letter and sends it. The permit note — the letter does
// not replace the filming permit — is always shown. Every text from lib/i18n. Light v4 (E3 batch 2, G-PROJ).
import { useState } from 'react';
import { useLocale, useT } from '../../../../lib/i18n/client.js';
import { buildLetter, RECIPIENTS } from '../../../../lib/notices/letter.js';
import { ProjectWorkspace } from '../project-nav.js';
import { steps, cardAction, replyLine, PERMIT_NOTE, REPLY_CHOICES, formatDate } from './provinces-view.js';
import PageHeader from '../../../components/ui/page-header.js';
import Panel from '../../../components/ui/panel.js';
import Notice from '../../../components/ui/notice.js';
import Button from '../../../components/ui/button.js';
import Select from '../../../components/ui/select.js';
import TextArea from '../../../components/ui/text-area.js';
import RadioGroup from '../../../components/ui/radio-group.js';
import Stepper from '../../../components/ui/stepper.js';
import EmptyState from '../../../components/ui/empty-state.js';
import { cx } from '../../../components/ui/cx.js';
import styles from '../../projects.module.css';

async function send(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) }).catch(() => null);
  return { res, body: res ? await res.json().catch(() => ({})) : {} };
}

function NoticeSteps({ notice }) {
  const t = useT();
  const items = steps(notice).map((s, i, all) => ({
    label: t(`notices.step.${s.key}`),
    state: s.done ? 'done' : (i === 0 || all[i - 1].done) ? 'current' : 'todo'
  }));
  const stateLabels = { done: t('notices.step_state.done'), current: t('notices.step_state.current'), todo: t('notices.step_state.todo') };
  return <Stepper steps={items} label={t('notices.steps.label')} stateLabels={stateLabels} />;
}

function Card({ notice, project, selected, onSelect, onChanged }) {
  const t = useT();
  const locale = useLocale();
  const [recipient, setRecipient] = useState(notice.recipient || 'peoples_committee');
  const [reply, setReply] = useState({ response: '', note: '' });
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const action = cardAction(notice, project.permission, { archived: project.stage === 'archived' });
  const line = replyLine(notice);
  const names = notice.locations.map((l) => (locale === 'vi' ? l.name_vi : l.name_en)).join(', ');

  async function submit() {
    setBusy(true);
    const { res, body } = await send(`/api/notices/${notice.notice_id}/submit`);
    setBusy(false);
    if (res?.ok) onChanged(t('notices.submitted'));
    else setProblem(body.error === 'SHOOT_DATE_REQUIRED' ? t('notices.missing.shoot_date') : t('notices.failed'));
  }
  async function download(kind) {
    setBusy(true);
    if (action.record) {
      const { res } = await send(`/api/notices/${notice.notice_id}/download`, { recipient });
      if (!res?.ok) { setBusy(false); setProblem(t('notices.failed')); return; }
    }
    setBusy(false);
    const url = kind === 'pdf'
      ? `/projects/${project.project_id}/provinces/${notice.notice_id}/print?recipient=${recipient}`
      : `/api/notices/${notice.notice_id}/letter?format=docx&recipient=${recipient}`;
    window.open(url, kind === 'pdf' ? '_blank' : '_self');
    if (action.record) onChanged(null);
  }
  async function saveReply(e) {
    e.preventDefault();
    if (!reply.response) return;
    setBusy(true);
    const { res } = await send(`/api/notices/${notice.notice_id}/reply`, { response: reply.response, note: reply.note || undefined });
    setBusy(false);
    if (res?.ok) onChanged(t('notices.reply_saved'));
    else setProblem(t('notices.failed'));
  }

  return (
    <li className={cx(styles.noticeCard, selected && styles.noticeCardOn)}>
      <div className={styles.memberName}>
        <Button variant="text" size="compact" className={styles.noticeName} aria-pressed={selected} onClick={onSelect}>{notice.province.name}</Button>
        <span className={styles.small}>{t('notices.locations', { names })}</span>
      </div>
      <NoticeSteps notice={notice} />
      <p className={styles.text}>
        <strong>{t('notices.reply.label')}:</strong> {t(line.status)}{line.date ? ` · ${t('notices.reply.on', { date: line.date })}` : ''}
      </p>
      {line.note ? <p className={cx(styles.text, styles.preWrap)}>{line.note}</p> : null}
      {problem ? <Notice tone="danger">{problem}</Notice> : null}
      {action.kind === 'submit' || action.kind === 'resubmit' ? (
        <div className={styles.stackTight}>
          {action.kind === 'resubmit' ? <Notice tone="warning" title={t('notices.action.changes')}>{action.note}</Notice> : null}
          <div className={styles.actions}>
            <Button disabled={action.disabled || busy} busy={busy} aria-describedby={action.disabled ? `why-${notice.notice_id}` : undefined} onClick={submit}>
              {t(action.kind === 'resubmit' ? 'notices.action.resubmit' : 'notices.action.submit')}
            </Button>
          </div>
          {action.disabled ? <span id={`why-${notice.notice_id}`} className={styles.danger}>{t(action.reason)}</span> : null}
        </div>
      ) : null}
      {action.kind === 'waiting' ? <p className={styles.muted}>{t('notices.action.waiting')}</p> : null}
      {action.kind === 'download' || action.kind === 'reply' ? (
        <div className={styles.downloadRow}>
          <Select
            label={t('notices.action.recipient')}
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            disabled={Boolean(notice.sent_at) && action.kind === 'reply'}
            options={RECIPIENTS.map((r) => ({ value: r, label: t(`notices.recipient.${r}`) }))}
          />
          <div className={styles.actions}>
            <Button variant="outline" size="small" disabled={busy} onClick={() => download('docx')}>{t('notices.action.download_docx')}</Button>
            <Button variant="outline" size="small" disabled={busy} onClick={() => download('pdf')}>{t('notices.action.download_pdf')}</Button>
          </div>
        </div>
      ) : null}
      {notice.sent_at ? <p className={styles.small}>{t('notices.sent_hint', { date: formatDate(notice.sent_at) })}</p> : null}
      {action.kind === 'reply' ? (
        <form onSubmit={saveReply} className={cx(styles.stackTight, styles.replyForm)}>
          <RadioGroup
            legend={t('notices.action.reply')}
            name={`reply-${notice.notice_id}`}
            value={reply.response}
            onChange={(e) => setReply((x) => ({ ...x, response: e.target.value }))}
            options={REPLY_CHOICES.map((r) => ({ value: r, label: t(`notices.reply.${r}`) }))}
          />
          <TextArea label={t('notices.action.reply_note')} rows={2} maxLength={2000} value={reply.note} onChange={(e) => setReply((x) => ({ ...x, note: e.target.value }))} />
          <div className={styles.actions}>
            <Button type="submit" disabled={!reply.response || busy} busy={busy}>{t('notices.action.reply_save')}</Button>
          </div>
        </form>
      ) : null}
    </li>
  );
}

function Preview({ notice, project }) {
  const t = useT();
  if (!notice) return null;
  const letter = buildLetter({ projectName: project.project_name, provinceName: notice.province.name, summary: notice.summary }, notice.recipient || 'peoples_committee');
  return (
    <Panel aria-labelledby="preview" className={styles.preview}>
      <div className={styles.stackTight}>
        <h2 id="preview" className={styles.panelTitle}>{t('notices.preview')}</h2>
        <p className={styles.small}>{t('notices.preview_hint')}</p>
        <div className={styles.letter}>
          {letter.paragraphs.map((p, i) => (
            <p key={i} lang={p.lang} className={cx(styles.letterLine, (i === 0 || p.lang !== letter.paragraphs[i - 1]?.lang) && styles.letterLead)}>{p.text}</p>
          ))}
        </div>
      </div>
    </Panel>
  );
}

function AddProvince({ project, notices, locations, onAdded }) {
  const t = useT();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState('');
  const [failed, setFailed] = useState(null);
  const sentProvinces = new Set(notices.filter((n) => n.sent_at).map((n) => n.province.id));
  const known = new Set(notices.flatMap((n) => n.locations.map((l) => l.location_id)));
  const options = locations.filter((l) => !sentProvinces.has(l.province_id) && !known.has(l.location_id));
  async function add(e) {
    e.preventDefault();
    if (!choice) return;
    const { res, body } = await send(`/api/projects/${project.project_id}/interests`, { location_id: choice });
    const province = locations.find((l) => l.location_id === choice)?.province_name;
    if (res?.status === 201) { setOpen(false); setChoice(''); onAdded(t(body.created ? 'notices.added' : 'notices.joined', { province })); }
    else setFailed(body.error === 'ALREADY_SENT' ? t('notices.interest.already_sent') : t('notices.failed'));
  }
  if (!['owner', 'edit'].includes(project.permission) || project.stage === 'archived') return null;
  if (!open) return <div className={styles.actions}><Button variant="secondary" onClick={() => setOpen(true)}>{t('notices.add_province')}</Button></div>;
  return (
    <Panel as="form" onSubmit={add} aria-label={t('notices.add_province')}>
      <div className={styles.stack}>
        {options.length ? (
          <Select
            label={t('notices.add_choose')}
            value={choice}
            onChange={(e) => setChoice(e.target.value)}
            placeholder={t('projects.field.choose')}
            options={options.map((l) => ({ value: l.location_id, label: `${l.province_name} — ${locale === 'vi' ? l.name_vi : l.name_en}` }))}
          />
        ) : <p className={styles.muted}>{t('notices.add_none')}</p>}
        <div className={styles.actions}>
          <Button type="submit" disabled={!choice}>{t('notices.add_submit')}</Button>
          <Button variant="outline" onClick={() => setOpen(false)}>{t('projects.panel.cancel')}</Button>
        </div>
        {failed ? <Notice tone="danger">{failed}</Notice> : null}
      </div>
    </Panel>
  );
}

export default function ProvincesClient({ project, initialNotices, locations }) {
  const t = useT();
  const [notices, setNotices] = useState(initialNotices);
  const [selected, setSelected] = useState(initialNotices[0]?.notice_id ?? null);
  const [status, setStatus] = useState(null);

  async function reload(message) {
    const res = await fetch(`/api/projects/${project.project_id}/notices`).catch(() => null);
    if (res?.ok) {
      const body = await res.json();
      setNotices(body.notices);
      if (!selected && body.notices[0]) setSelected(body.notices[0].notice_id);
    }
    if (message) setStatus(message);
  }
  const current = notices.find((n) => n.notice_id === selected) ?? notices[0];

  return (
    <ProjectWorkspace t={t} projectId={project.project_id} current="provinces" project={project}>
      <PageHeader eyebrow={t('notices.meta.title')} title={project.project_name} lead={t('notices.purpose')} />
      <Notice tone="warning" role="note">{t(PERMIT_NOTE)}</Notice>
      {status ? <Notice tone="success">{status}</Notice> : null}
      {['owner', 'edit'].includes(project.permission) ? null : <Notice tone="info" role="note">{t('notices.read_only')}</Notice>}
      <AddProvince project={project} notices={notices} locations={locations} onAdded={(m) => reload(m)} />
      {notices.length === 0 ? (
        <EmptyState title={t('notices.title')} text={t('notices.empty')} icon="map" />
      ) : (
        <div className={styles.noticeLayout}>
          <ul className={styles.findings}>
            {notices.map((n) => <Card key={n.notice_id} notice={n} project={project} selected={n.notice_id === current?.notice_id} onSelect={() => setSelected(n.notice_id)} onChanged={(m) => reload(m)} />)}
          </ul>
          <Preview notice={current} project={project} />
        </div>
      )}
    </ProjectWorkspace>
  );
}
