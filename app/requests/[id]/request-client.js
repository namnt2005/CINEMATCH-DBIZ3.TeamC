'use client';
// SC-25 in the order of docs/screens/screen-spec-SC-25.md: status (#4), the five-step bar (#5, D7), summary (#6),
// message thread (#7), partner response card (#8), NDA box (#9), Confirm (#10), partner buttons (#11), composer (#12)
// and the consequences note (#13). The server checks every action again (BR-005). Messages are read-only once sent
// (BR-009): the thread has no edit or delete control. End states change nothing here. Every text from lib/i18n.
import { useState } from 'react';
import { useT } from '../../../lib/i18n/client.js';
import { stepper, endState, buttons, composerValid, showWithdrawHint, CONSEQUENCE_KEY, MESSAGE_MAX } from '../request-view.js';
import { statusTone } from '../status-tone.js';
import PageHeader from '../../components/ui/page-header.js';
import Panel from '../../components/ui/panel.js';
import Badge from '../../components/ui/badge.js';
import Button from '../../components/ui/button.js';
import Stepper from '../../components/ui/stepper.js';
import Checkbox from '../../components/ui/checkbox.js';
import TextArea from '../../components/ui/text-area.js';
import Notice from '../../components/ui/notice.js';
import styles from '../requests.module.css';

const vnDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');

async function post(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }).catch(() => null);
  return { ok: Boolean(res?.ok), body: res ? await res.json().catch(() => ({})) : {} };
}

export default function RequestClient({ initial, viewer }) {
  const t = useT();
  const [r, setR] = useState(initial);
  const [message, setMessage] = useState('');
  const [note, setNote] = useState('');
  const [partnerNda, setPartnerNda] = useState(false);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const ui = buttons(r);
  const ended = endState(r);
  const partner = viewer === 'partner';
  const listHref = partner ? '/requests' : `/requests?project=${r.project.project_id}`;
  const partnerHref = partner ? `/partners/${r.organisation.slug}` : `/partners/${r.organisation.slug}?project=${r.project.project_id}`;

  async function reload() {
    const res = await fetch(`/api/requests/${r.request_id}`).catch(() => null);
    if (res?.ok) setR(await res.json());
  }
  async function act(path, body) {
    setBusy(true);
    const out = await post(`/api/requests/${r.request_id}/${path}`, body);
    setBusy(false);
    setStatus(out.ok ? { ok: true, text: t('requests.saved') } : { ok: false, text: out.body.error ? t(`partners.api.${String(out.body.error).toLowerCase()}`) : t('requests.failed') });
    if (out.ok) await reload();
    return out.ok;
  }

  return (
    <div className={styles.main}>
      <div className={styles.row}>
        <a href={listHref} className={styles.link}>← {t('requests.title')}</a>
        <a href={partnerHref} className={styles.link}>{t('requests.view_partner')}</a>
      </div>
      <PageHeader title={partner ? r.project.project_name : r.organisation.org_name}
        lead={<Badge tone={statusTone(r.status)} label={t(`requests.status.${r.status}`)} />} />

      {ended ? <Notice tone={ended === 'declined' ? 'danger' : 'warning'} role="status" title={t('requests.end_state', { status: t(`requests.status.${ended}`) })} /> : (
        <Stepper label={t('requests.steps.label')}
          steps={stepper(r).map(s => ({ label: t(`requests.step.${s.key}`), state: s.state }))}
          stateLabels={{ done: t('requests.step_state.done'), current: t('requests.step_state.current'), todo: t('requests.step_state.todo') }} />
      )}

      {status ? <Notice tone={status.ok ? 'success' : 'danger'} title={status.text} /> : null}

      <div className={styles.columns}>
        <div className={styles.stack}>
          <Panel aria-labelledby="summary">
            <div className={styles.stackTight}>
              <h2 id="summary" className={styles.sectionTitle}>{t('requests.summary')}</h2>
              <p className={styles.text}>{t('requests.project_line', { project: r.project.project_name, date: vnDate(r.project.shoot_date) || '—' })}</p>
              <p className={styles.text}>{t('requests.services', { list: r.services.map(g => t(`partners.group.${g}`)).join(', ') })}</p>
              <p className={styles.small}>{t('requests.sent_at', { date: vnDate(r.sent_at) })}</p>
              {r.note ? <p className={styles.text}>{r.note}</p> : null}
              <p className={styles.small}>{t(`requests.component_c.${r.component_c}`)}</p>
            </div>
          </Panel>

          {showWithdrawHint(r) && ui.withdraw ? <Notice tone="warning" role="note">{t('requests.withdraw_hint')}</Notice> : null}

          <Panel aria-labelledby="thread">
            <div className={styles.stack}>
              <h2 id="thread" className={styles.sectionTitle}>{t('requests.thread')}</h2>
              {r.messages.length === 0 ? <p className={styles.small}>{t('requests.no_messages')}</p> : (
                <ol className={styles.thread}>
                  {r.messages.map(m => (
                    <li key={m.message_id} className={`${styles.message} ${m.author === (partner ? 'partner' : 'producer') ? styles.messageMine : ''}`}>
                      <p className={styles.messageHead}>
                        <span><strong>{t(`requests.author.${m.author}`)}</strong>{m.author_name ? ` · ${m.author_name}` : ''}</span>
                        <span>{vnDate(m.created_at)}</span>
                      </p>
                      <p className={styles.text}>{m.body}</p>
                    </li>
                  ))}
                </ol>
              )}
              {r.can.message ? (
                <form className={styles.stackTight} onSubmit={async (e) => { e.preventDefault(); if (composerValid(message) && await act('messages', { body: message })) setMessage(''); }}>
                  <TextArea label={t('requests.composer')} rows={3} value={message} maxLength={MESSAGE_MAX} onChange={e => setMessage(e.target.value)}
                    counter={t('requests.form.counter', { length: message.length, max: MESSAGE_MAX })} />
                  <div className={styles.actions}>
                    <Button type="submit" size="small" disabled={!composerValid(message)} busy={busy}>{t('requests.send_message')}</Button>
                  </div>
                </form>
              ) : null}
            </div>
          </Panel>
        </div>

        <div className={styles.stack}>
          <Panel aria-labelledby="response">
            <div className={styles.stackTight}>
              <h2 id="response" className={styles.sectionTitle}>{t('requests.response_card')}</h2>
              {r.responded_at ? <p className={styles.text}>{r.response_note || t(`requests.status.${r.status}`)}</p> : <p className={styles.small}>{t('requests.waiting')}</p>}
              {r.nda.producer && r.nda.partner ? <Notice tone="success" role="none">{t('requests.nda_done')}</Notice> : null}
            </div>
          </Panel>

          {ui.partner ? (
            <Panel aria-labelledby="respond">
              <div className={styles.stack}>
                <h2 id="respond" className={styles.sectionTitle}>{t('requests.respond.title')}</h2>
                <TextArea label={t('requests.respond.note')} rows={3} value={note} onChange={e => setNote(e.target.value)} maxLength={MESSAGE_MAX} />
                <Checkbox label={t('requests.respond.nda_box', { version: r.nda.version })} checked={partnerNda} onChange={e => setPartnerNda(e.target.checked)} />
                <a href="/legal/nda" target="_blank" rel="noreferrer" className={styles.link}>{t('requests.nda_link')}</a>
                <div className={styles.actions}>
                  <Button size="small" disabled={!partnerNda} busy={busy} onClick={() => act('respond', { decision: 'accepted', nda_accepted: true, note })}>{t('requests.respond.accepted')}</Button>
                  {['under_review', 'info_requested', 'declined'].map(d => (
                    <Button key={d} variant="outline" size="small" disabled={busy} onClick={() => act('respond', { decision: d, note })}>{t(`requests.respond.${d}`)}</Button>
                  ))}
                </div>
              </div>
            </Panel>
          ) : null}

          {ui.ndaBox || ui.confirm !== 'hidden' || ui.withdraw ? (
            <Panel aria-labelledby="producer-actions">
              <div className={styles.stack}>
                <h2 id="producer-actions" className={styles.sectionTitle}>{t('requests.actions.title')}</h2>
                {ui.ndaBox ? (
                  <>
                    <Checkbox label={t('requests.nda_box', { version: r.nda.version })} checked={false} disabled={busy}
                      onChange={() => act('nda', { nda_version: r.nda.version, accepted: true })} />
                    <a href="/legal/nda" target="_blank" rel="noreferrer" className={styles.link}>{t('requests.nda_link')}</a>
                  </>
                ) : null}
                <div className={styles.actions}>
                  {ui.confirm !== 'hidden' ? <Button size="small" disabled={ui.confirm !== 'enabled'} busy={busy} aria-describedby="consequence" onClick={() => act('confirm')}>{t('requests.confirm')}</Button> : null}
                  {ui.withdraw ? <Button variant="outline" size="small" disabled={busy} onClick={() => act('withdraw', {})}>{t('requests.withdraw')}</Button> : null}
                </div>
                {ui.confirm !== 'hidden' ? <p id="consequence" className={styles.small}>{t(CONSEQUENCE_KEY)}</p> : null}
              </div>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
