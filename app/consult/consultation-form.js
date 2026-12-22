'use client';
// SC-33 in the order of docs/screens/screen-spec-SC-33.md: title and purpose (#2), topic chips (#3), time zone (#4),
// 1–3 preferred times (#5–#6) each with its Hanoi time (#7), the request summary (#8), *Send request* (#9) and
// *Your requests* (#10). VFDA replies by email — there is no calendar (BR-005). Every text from lib/i18n.
// Light v4 (E3 batch 2, G-PROJ): ui components and tokens only; the page puts it in a plain page or, with
// ?project=, in the project workspace.
import { useEffect, useState } from 'react';
import { useT } from '../../lib/i18n/client.js';
import { TOPICS, canSend, canAddTime, hanoiTime, toRequest, defaultZone, formatInZone, requestStatus, isValidZone, timePair } from './consultation-view.js';
import PageHeader from '../components/ui/page-header.js';
import Panel from '../components/ui/panel.js';
import Notice from '../components/ui/notice.js';
import Button from '../components/ui/button.js';
import Badge from '../components/ui/badge.js';
import Chip from '../components/ui/chip.js';
import Select from '../components/ui/select.js';
import TextField from '../components/ui/text-field.js';
import { cx } from '../components/ui/cx.js';
import styles from '../projects/projects.module.css';

const ZONES = ['Asia/Ho_Chi_Minh', 'Asia/Seoul', 'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Bangkok', 'Asia/Kolkata',
  'Australia/Sydney', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'America/New_York', 'America/Los_Angeles', 'UTC'];

export default function ConsultationForm({ initialRequests }) {
  const t = useT();
  const [topic, setTopic] = useState('');
  const [timezone, setTimezone] = useState('Asia/Ho_Chi_Minh');
  const [times, setTimes] = useState(['']);
  const [requests, setRequests] = useState(initialRequests);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [errors, setErrors] = useState({});

  useEffect(() => { setTimezone(defaultZone()); }, []); // the browser's zone (#4), after hydration
  const zones = ZONES.includes(timezone) ? ZONES : [timezone, ...ZONES];
  const ready = canSend({ topic, timezone, times });
  const setTime = (i, v) => setTimes((list) => list.map((x, j) => (j === i ? v : x)));

  async function send(e) {
    e.preventDefault();
    if (!ready || sending) return;
    setSending(true);
    setResult(null);
    const res = await fetch('/api/consultations', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(toRequest({ topic, timezone, times })) }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setSending(false);
    if (res?.status === 201) {
      setErrors({});
      setResult(body.email === 'sent' ? 'sent' : 'saved');
      setTopic('');
      setTimes(['']);
      const list = await fetch('/api/consultations').then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (list) setRequests(list.requests);
    } else if (res?.status === 422 && body.fields) {
      setErrors(body.fields);
    } else {
      setResult('failed');
    }
  }

  return (
    <div className={cx(styles.workspaceMain, styles.consult)}>
      <PageHeader title={t('consult.title')} lead={t('consult.purpose')} />

      {result === 'sent' ? <Notice tone="success">{t('consult.sent')}</Notice> : null}
      {result === 'saved' ? <Notice tone="warning">{t('consult.saved_no_email')}</Notice> : null}
      {result === 'failed' ? <Notice tone="danger">{t('consult.failed')}</Notice> : null}

      <Panel as="form" onSubmit={send} padding="large" aria-label={t('consult.title')}>
        <div className={styles.stack}>
          <fieldset className={styles.fieldset}>
            <legend className={cx(styles.legend, styles.legendGap)}>{t('consult.topic.label')}</legend>
            <div className={styles.chipRow}>
              {TOPICS.map((v) => <Chip key={v} label={t(`consult.topic.${v}`)} selected={topic === v} onClick={() => setTopic(v)} />)}
            </div>
            {errors.topic ? <p role="alert" className={styles.danger}>{t(errors.topic)}</p> : null}
          </fieldset>

          <Select
            label={t('consult.timezone')}
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            options={zones.map((z) => ({ value: z, label: z }))}
            error={errors.timezone || !isValidZone(timezone) ? t('consult.error.timezone') : undefined}
          />

          <fieldset className={styles.fieldset}>
            <legend className={cx(styles.legend, styles.legendGap)}>{t('consult.times')}</legend>
            {times.map((value, i) => {
              const hanoi = hanoiTime(value, timezone);
              return (
                <div key={i} className={styles.timeRow}>
                  <TextField
                    label={t('consult.time_label', { n: i + 1, zone: timezone })}
                    type="datetime-local"
                    value={value}
                    onChange={(e) => setTime(i, e.target.value)}
                    hint={hanoi ? t('consult.hanoi_time', { time: hanoi }) : undefined}
                  />
                  {times.length > 1 ? <Button variant="outline" size="small" onClick={() => setTimes((list) => list.filter((_, j) => j !== i))}>{t('consult.remove_time')}</Button> : null}
                </div>
              );
            })}
            {canAddTime(times) ? <div className={styles.actions}><Button variant="text" size="small" onClick={() => setTimes((list) => [...list, ''])}>{t('consult.add_time')}</Button></div> : null}
            {errors.preferred_times ? <p role="alert" className={styles.danger}>{t(errors.preferred_times)}</p> : null}
          </fieldset>

          <Panel tone="sage" aria-labelledby="summary">
            <div className={styles.stackTight}>
              <h2 id="summary" className={styles.legend}>{t('consult.summary')}</h2>
              <p className={styles.text}>{topic ? t(`consult.topic.${topic}`) : t('consult.summary_no_topic')}</p>
              <ul className={styles.diffList}>
                {times.map((v) => timePair(v, timezone)).filter(Boolean).map((pair, i) => <li key={i}>{t('consult.summary_time', pair)}</li>)}
              </ul>
            </div>
          </Panel>

          <div className={styles.actions}>
            <Button type="submit" disabled={!ready || sending} busy={sending} aria-busy={sending}>{t(sending ? 'consult.sending' : 'consult.send')}</Button>
          </div>
        </div>
      </Panel>

      <section aria-labelledby="mine" className={styles.stackTight}>
        <h2 id="mine" className={styles.panelTitle}>{t('consult.mine')}</h2>
        {requests.length === 0 ? <p className={styles.muted}>{t('consult.none')}</p> : (
          <ul className={styles.findings}>
            {requests.map((r) => (
              <li key={r.booking_id} className={styles.noticeCard}>
                <div className={styles.row}>
                  <strong className={styles.docName}>{t(`consult.topic.${r.topic}`)}</strong>
                  <Badge tone={r.booking_status === 'confirmed' ? 'success' : 'warning'} label={t(requestStatus(r))} />
                </div>
                <ul className={styles.diffList}>
                  {r.preferred_times.map((p) => <li key={p}>{t('consult.summary_time', { local: formatInZone(p, r.timezone), zone: r.timezone, hanoi: formatInZone(p, 'Asia/Ho_Chi_Minh') })}</li>)}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
