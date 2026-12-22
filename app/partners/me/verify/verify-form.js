'use client';
// SC-22 in the order of docs/screens/screen-spec-SC-22.md: title (#2), organisation summary (#3), PDF (#4), references
// (#5, #6), checklist (#7), Submit (#8), Cancel (#9), what VFDA checks — and does not (#10), after you submit (#11),
// history (#12). PDF only, at most 25 MB. The file is uploaded straight to Storage with a signed URL; the server
// checks it again (R10).
import { useState } from 'react';
import { useT } from '../../../../lib/i18n/client.js';
import { checklist, canSubmit, CHECKS_KEYS, MAX_PDF } from '../partner-view.js';
import Breadcrumb from '../../../components/ui/breadcrumb.js';
import PageHeader from '../../../components/ui/page-header.js';
import Panel from '../../../components/ui/panel.js';
import Button from '../../../components/ui/button.js';
import TextField from '../../../components/ui/text-field.js';
import FileInput from '../../../components/ui/file-input.js';
import Notice from '../../../components/ui/notice.js';
import styles from '../../partners.module.css';

const vnDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');

export default function VerifyForm({ org, initial }) {
  const t = useT();
  const [history, setHistory] = useState(initial);
  const [file, setFile] = useState(null);
  const [refs, setRefs] = useState(['', '']);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const pending = Boolean(history.current);
  const state = { file, references: refs, pending };
  const list = checklist(state);

  async function submit(e) {
    e.preventDefault();
    if (!canSubmit(state)) return;
    setBusy(true);
    setStatus(null);
    const post = (url, body) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    const up = await post('/api/partners/me/verification/upload', { size: file.size, content_type: file.type });
    const slot = up?.ok ? await up.json() : null;
    const put = slot ? await fetch(slot.upload_url, { method: 'PUT', headers: { 'content-type': 'application/pdf' }, body: file }).catch(() => null) : null;
    const res = put?.ok ? await post('/api/partners/me/verification', { path: slot.path, reference_projects: refs }) : null;
    setBusy(false);
    if (res?.status === 201) {
      setStatus({ ok: true, text: t('verification.submitted') });
      const next = await fetch('/api/partners/me/verification').then(r => (r.ok ? r.json() : null)).catch(() => null);
      if (next) setHistory(next);
    } else setStatus({ ok: false, text: t('verification.failed') });
  }

  const locked = pending || busy;
  return (
    <div className={styles.main}>
      <Breadcrumb label={t('ui.breadcrumb')} items={[{ label: t('org.title'), href: '/partners/me' }, { label: t('verification.title') }]} />
      <PageHeader title={t('verification.title')} lead={t('verification.purpose')} />
      <Panel aria-labelledby="org-summary">
        <div className={styles.stackTight}>
          <h2 id="org-summary" className={styles.cardTitle}>{org.org_name}</h2>
          <p className={styles.small}>{org.legal_form} · {org.service_groups.map(g => t(`partners.group.${g}`)).join(' · ')}</p>
        </div>
      </Panel>
      {pending ? <Notice tone="info" title={t('verification.pending_readonly')} /> : null}

      <div className={styles.columns}>
        <Panel as="form" onSubmit={submit} padding="large" aria-label={t('verification.title')}>
          <div className={styles.stack}>
            <FileInput label={t('verification.file')} buttonLabel={t('verification.choose_file')} noFileLabel={t('verification.no_file')}
              accept="application/pdf,.pdf" maxBytes={MAX_PDF} disabled={locked} onSelect={setFile}
              tooLargeMessage={t('verification.too_large')} wrongTypeMessage={t('verification.wrong_type')} />
            <fieldset className={styles.fieldset}>
              <legend className={styles.subTitle}>{t('verification.references')}</legend>
              {refs.map((r, i) => (
                <div key={i} className={styles.row}>
                  <TextField className={styles.grow} label={t('verification.reference_n', { n: i + 1 })} value={r} maxLength={200} disabled={locked}
                    onChange={e => setRefs(list => list.map((x, j) => (j === i ? e.target.value : x)))} />
                  {refs.length > 2 ? <Button variant="text" size="small" disabled={locked} onClick={() => setRefs(list => list.filter((_, j) => j !== i))}>{t('verification.remove_reference')}</Button> : null}
                </div>
              ))}
              {refs.length < 10 ? <div><Button variant="outline" size="small" disabled={locked} onClick={() => setRefs(list => [...list, ''])}>{t('verification.add_reference')}</Button></div> : null}
            </fieldset>
            <div className={styles.stackTight}>
              <h2 className={styles.subTitle}>{t('verification.checklist.title')}</h2>
              <ul className={styles.plainList}>
                {Object.entries(list).map(([k, done]) => (
                  <li key={k} className={styles.check}>
                    <span className={`${styles.checkMark} ${done ? styles.checkDone : ''}`} aria-hidden="true">{done ? '✓' : '○'}</span>
                    <span>{t(`verification.checklist.${k}`)}<span className="visually-hidden"> — {t(done ? 'verification.checklist.done' : 'verification.checklist.todo')}</span></span>
                  </li>
                ))}
              </ul>
            </div>
            {status ? <Notice tone={status.ok ? 'success' : 'danger'} title={status.text} /> : null}
            <div className={styles.actions}>
              <Button type="submit" disabled={!canSubmit(state)} busy={busy}>{t(busy ? 'verification.sending' : 'verification.submit')}</Button>
              <Button variant="outline" href="/partners/me">{t('verification.cancel')}</Button>
            </div>
          </div>
        </Panel>

        <div className={styles.stack}>
          <Panel as="aside" tone="sage" aria-labelledby="checks">
            <div className={styles.stackTight}>
              <h2 id="checks" className={styles.sectionTitle}>{t(CHECKS_KEYS[0])}</h2>
              <ul className={styles.bullets}>{CHECKS_KEYS.slice(1).map(k => <li key={k}>{t(k)}</li>)}</ul>
              <p className={styles.caption}>{t('partners.checked.draft')}</p>
            </div>
          </Panel>
          <Panel aria-labelledby="after">
            <div className={styles.stackTight}>
              <h2 id="after" className={styles.sectionTitle}>{t('verification.after')}</h2>
              <p className={styles.text}>{t('verification.after_steps')}</p>
            </div>
          </Panel>
          <Panel aria-labelledby="history">
            <div className={styles.stackTight}>
              <h2 id="history" className={styles.sectionTitle}>{t('verification.history')}</h2>
              {history.history.length === 0 ? <p className={styles.small}>{t('org.verification.none')}</p> : (
                <ul className={styles.plainList}>
                  {history.history.map(h => (
                    <li key={h.request_id} className={styles.stackTight}>
                      <p className={styles.text}>{t('verification.history_row', { status: t(`verification.status.${h.status}`), submitted: vnDate(h.submitted_at), decided: h.decided_at ? t('verification.decided_on', { date: vnDate(h.decided_at) }) : '' })}</p>
                      {h.reason ? <p className={styles.small}>{h.reason}</p> : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
