'use client';
// SC-32, VFDA side: tabs by review state, the letter as the crew will download it, Approve / Request changes
// (a note is required), and on approved letters already downloaded, the province's reply (M7 D3, BR-003).
// Every review writes one audit_log row on the server. Every text from lib/i18n.
import { useState } from 'react';
import { useLocale, useT } from '../../../lib/i18n/client.js';
import { buildLetter } from '../../../lib/notices/letter.js';
import { staffTabs, replyLine, REPLY_CHOICES, formatDate } from '../../projects/[id]/provinces/provinces-view.js';
import Panel from '../../components/ui/panel.js';
import Button from '../../components/ui/button.js';
import Tabs, { TabPanel } from '../../components/ui/tabs.js';
import TextArea from '../../components/ui/text-area.js';
import RadioGroup from '../../components/ui/radio-group.js';
import Notice from '../../components/ui/notice.js';
import EmptyState from '../../components/ui/empty-state.js';
import LoadingState from '../../components/ui/loading-state.js';
import styles from '../staff.module.css';

async function send(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  return { res, body: res ? await res.json().catch(() => ({})) : {} };
}

function Row({ notice, onDone }) {
  const t = useT();
  const locale = useLocale();
  const [mode, setMode] = useState(null);
  const [note, setNote] = useState('');
  const [reply, setReply] = useState({ response: '', note: '' });
  const [failed, setFailed] = useState(null);
  const [busy, setBusy] = useState(false);
  const letter = buildLetter({ projectName: notice.project_name, provinceName: notice.province.name, summary: notice.summary }, notice.recipient || 'peoples_committee');
  const names = notice.locations.map(l => (locale === 'vi' ? l.name_vi : l.name_en)).join(', ');
  const line = replyLine(notice);

  async function review(decision) {
    if (decision === 'request_changes' && !note.trim()) { setFailed(t('notices.error.note_required')); return; }
    setBusy(true);
    const { res, body } = await send(`/api/admin/notices/${notice.notice_id}/review`, decision === 'approve' ? { decision } : { decision, note });
    setBusy(false);
    if (res?.ok) onDone(t(decision === 'approve' ? 'notices.staff.done_approve' : 'notices.staff.done_changes'));
    else setFailed(body.fields?.note ? t(body.fields.note) : t('notices.staff.failed'));
  }
  async function saveReply(e) {
    e.preventDefault();
    setBusy(true);
    const { res } = await send(`/api/notices/${notice.notice_id}/reply`, { response: reply.response, note: reply.note || undefined });
    setBusy(false);
    if (res?.ok) onDone(t('notices.reply_saved'));
    else setFailed(t('notices.staff.failed'));
  }

  return (
    <li>
      <Panel as="article" aria-labelledby={`notice-${notice.notice_id}`}>
        <div className={styles.stack}>
          <div className={styles.stackTight}>
            <h2 id={`notice-${notice.notice_id}`} className={styles.sectionTitle}>{t('notices.staff.project', { project: notice.project_name, province: notice.province.name })}</h2>
            <p className={styles.small}>{t('notices.locations', { names })}</p>
          </div>
          {notice.review_note && notice.review_status === 'changes_requested' ? <Notice tone="warning" role="none" title={t('notices.action.changes')}>{notice.review_note}</Notice> : null}
          <details className={styles.details}>
            <summary>{t('notices.preview')}</summary>
            {letter.paragraphs.map((p, i) => <p key={i} lang={p.lang} className={styles.letter}>{p.text}</p>)}
          </details>
          {failed ? <Notice tone="danger" title={failed} /> : null}
          {notice.review_status === 'submitted' ? (
            <div className={styles.stackTight}>
              {mode === 'changes' ? <TextArea label={t('notices.staff.note')} rows={3} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} /> : null}
              <div className={styles.actions}>
                <Button size="small" busy={busy} onClick={() => review('approve')}>{t('notices.staff.approve')}</Button>
                <Button variant="outline" size="small" disabled={busy} onClick={() => (mode === 'changes' ? review('request_changes') : setMode('changes'))}>{t('notices.staff.request_changes')}</Button>
              </div>
            </div>
          ) : null}
          {notice.review_status === 'approved' ? (
            <div className={styles.stackTight}>
              <p className={styles.text}>{notice.sent_at ? t('notices.sent_hint', { date: formatDate(notice.sent_at) }) : t('notices.action.waiting_download')}</p>
              <p className={styles.text}><strong>{t('notices.reply.label')}:</strong> {t(line.status)}{line.date ? ` · ${t('notices.reply.on', { date: line.date })}` : ''}</p>
              {notice.sent_at ? (
                <form onSubmit={saveReply} className={styles.stackTight}>
                  <RadioGroup legend={t('notices.action.reply')} name={`staff-reply-${notice.notice_id}`} value={reply.response}
                    onChange={e => setReply(x => ({ ...x, response: e.target.value }))}
                    options={REPLY_CHOICES.map(r => ({ value: r, label: t(`notices.reply.${r}`) }))} />
                  <TextArea label={t('notices.action.reply_note')} rows={2} maxLength={2000} value={reply.note} onChange={e => setReply(x => ({ ...x, note: e.target.value }))} />
                  <div className={styles.actions}><Button type="submit" size="small" disabled={!reply.response} busy={busy}>{t('notices.action.reply_save')}</Button></div>
                </form>
              ) : null}
            </div>
          ) : null}
        </div>
      </Panel>
    </li>
  );
}

export default function NoticesQueue({ initialNotices }) {
  const t = useT();
  const [status, setStatus] = useState('submitted');
  const [notices, setNotices] = useState(initialNotices);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  async function load(next, done) {
    setLoading(true);
    const res = await fetch(`/api/admin/notices?status=${next}`).catch(() => null);
    setLoading(false);
    if (!res?.ok) { setError(true); return; }
    setError(false);
    setStatus(next);
    setNotices((await res.json()).notices);
    setMessage(done ?? null);
  }

  const tabs = staffTabs(status);
  return (
    <div className={styles.page}>
      <Tabs label={t('notices.staff.title')} idPrefix="notices" value={status} onChange={(id) => load(id)}
        items={tabs.map(tab => ({ id: tab.status, label: t(`notices.tab.${tab.status}`) }))} />
      {tabs.map(tab => (
        <TabPanel key={tab.status} id={tab.status} value={status} idPrefix="notices">
          {tab.status !== status ? null : (
            <div className={styles.stack}>
              {message ? <Notice tone="success" title={message} /> : null}
              {error ? <Notice tone="danger" title={t('notices.staff.failed')} /> : null}
              {loading ? <LoadingState label={t('ui.loading')} lines={3} /> : notices.length === 0 ? (
                <EmptyState icon="check" title={t('notices.staff.empty')} />
              ) : (
                <ul className={styles.plainList}>
                  {notices.map(n => <Row key={n.notice_id} notice={n} onDone={(m) => load(status, m)} />)}
                </ul>
              )}
            </div>
          )}
        </TabPanel>
      ))}
    </div>
  );
}
