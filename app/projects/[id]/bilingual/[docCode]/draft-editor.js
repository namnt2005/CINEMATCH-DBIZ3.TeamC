'use client';
// SC-28 in the order of docs/screens/screen-spec-SC-28.md: document picker (#3), progress (#4), English source (#5) and
// Vietnamese column (#6, autosave 2 s, lang="vi"), status (#7, A1), ✓ Proofread (#8) and Confirm whole document (D4),
// glossary (#9, mismatches highlighted), DRAFT / green strip (#10), PDF (#11), Save (#12), sync scroll (#13).
// Empty state: paste or .docx (4 MB), the consent box only with the paid plan and unticked at first (Q3).
// Light v4 (E3 batch 2, G-PROJ): ui components and tokens only. The source is read-only text; source and Vietnamese
// sit side by side from 768 px and stack below. A failed save keeps the typed text and offers to save that paragraph
// again. Editing a proofread paragraph sends it back to "not proofread" (the server resets it; the screen mirrors it).
// *Confirm whole document* only shows when the server allows it (confirmed partner with both NDAs, D4).
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useT, useLocale } from '../../../../../lib/i18n/client.js';
import { progressView, stripView, statusView, canMarkProofread, showConfirm, consentVisible, mismatchVars } from '../../../../../lib/drafts/view.js';
import { splitParagraphs } from '../../../../../lib/drafts/paragraphs.js';
import PageHeader from '../../../../components/ui/page-header.js';
import Panel from '../../../../components/ui/panel.js';
import Notice from '../../../../components/ui/notice.js';
import Button from '../../../../components/ui/button.js';
import Badge from '../../../../components/ui/badge.js';
import Select from '../../../../components/ui/select.js';
import TextArea from '../../../../components/ui/text-area.js';
import TextField from '../../../../components/ui/text-field.js';
import Checkbox from '../../../../components/ui/checkbox.js';
import FileInput from '../../../../components/ui/file-input.js';
import Dialog from '../../../../components/ui/dialog.js';
import ReadinessGauge from '../../../../components/ui/readiness-gauge.js';
import { cx } from '../../../../components/ui/cx.js';
import styles from '../../../projects.module.css';

const SYNC_KEY = 'cinematch.sc28.sync';
const DOCX = '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const DOCX_MAX = 4 * 1024 * 1024;

async function send(url, method, body) {
  const init = { method };
  if (body instanceof FormData) init.body = body;
  else if (body !== undefined) { init.headers = { 'content-type': 'application/json' }; init.body = JSON.stringify(body); }
  const res = await fetch(url, init).catch(() => null);
  return { status: res?.status ?? 0, body: res ? await res.json().catch(() => ({})) : {} };
}

export default function DraftEditor({ projectId, docCode, projectName, draft: initial, drafts, choices }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const base = `/api/projects/${projectId}/drafts/${docCode}`;
  const [draft, setDraft] = useState(initial);
  const [texts, setTexts] = useState(() => Object.fromEntries(initial.paragraphs.map((p) => [p.idx, p.target_text])));
  const [saving, setSaving] = useState({});
  const [failed, setFailed] = useState([]);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(null);
  const [source, setSource] = useState('');
  const [consent, setConsent] = useState(false);
  const [term, setTerm] = useState({ term_en: '', term_vi: '' });
  const [sync, setSync] = useState(true);
  const [ask, setAsk] = useState(null);                 // null | { kind: 'confirm' } | { kind: 'recreate', file }
  const timers = useRef({});

  useEffect(() => { try { const v = window.localStorage.getItem(SYNC_KEY); if (v !== null) setSync(v === 'true'); } catch {} }, []);
  const toggleSync = () => { setSync((s) => { try { window.localStorage.setItem(SYNC_KEY, String(!s)); } catch {} return !s; }); };

  async function reload() {
    const r = await send(base, 'GET');
    if (r.status === 200) { setDraft(r.body); setTexts(Object.fromEntries(r.body.paragraphs.map((p) => [p.idx, p.target_text]))); }
  }
  async function save(idx, text) {
    setSaving((s) => ({ ...s, [idx]: 'saving' }));
    const r = await send(`${base}/paragraphs/${idx}`, 'PATCH', { target_text: text });
    setSaving((s) => ({ ...s, [idx]: r.status === 200 ? 'saved' : 'error' }));
    if (r.status === 200) setDraft((d) => ({ ...d, paragraphs: d.paragraphs.map((p) => (p.idx === idx ? { ...p, target_text: text.trim(), status: 'machine', reviewed_by_name: null, reviewer_org_name: null, reviewed_at: null } : p)) }));
  }
  function type(idx, text) {
    setTexts((x) => ({ ...x, [idx]: text }));
    clearTimeout(timers.current[idx]);
    timers.current[idx] = setTimeout(() => { delete timers.current[idx]; save(idx, text); }, 2000);   // autosave after 2 s without typing
  }
  async function flush() {
    const pending = Object.keys(timers.current);
    for (const k of pending) { clearTimeout(timers.current[k]); delete timers.current[k]; await save(Number(k), texts[k] ?? ''); }
  }
  async function proofread(idx) {
    await flush();
    const r = await send(`${base}/paragraphs/${idx}/review`, 'POST', {});
    if (r.status === 200) await reload(); else setMessage({ ok: false, text: t(`checks.api.${String(r.body.error || 'not_found').toLowerCase()}`) });
  }
  async function confirmAll() {
    setAsk(null);
    await flush();
    const r = await send(`${base}/confirm`, 'POST', {});
    if (r.status === 200) { setMessage({ ok: true, text: t('drafts.confirm.done') }); await reload(); }
    else setMessage({ ok: false, text: t(`checks.api.${String(r.body.error || 'forbidden').toLowerCase()}`) });
  }
  function create(fromFile) {
    if (draft.exists) { setAsk({ kind: 'recreate', file: fromFile }); return; }
    runCreate(fromFile);
  }
  async function runCreate(fromFile) {
    setAsk(null);
    setMessage(null);
    let body;
    if (fromFile) { body = new FormData(); body.append('file', fromFile); body.append('consent', String(consent)); }
    else body = { text: source, consent };
    setBusy('create');
    const r = await send(base, 'POST', body);
    setBusy(null);
    if (r.status === 201) { setFailed(r.body.failed || []); setSource(''); await reload(); }
    else setMessage({ ok: false, text: t(r.body.fields ? Object.values(r.body.fields)[0] : `checks.api.${String(r.body.error || 'validation_error').toLowerCase()}`) });
  }
  async function retry(idx) {
    const r = await send(`${base}/translate`, 'POST', { idx, consent });
    if (r.status === 200) { setFailed((f) => f.filter((x) => x !== idx || r.body.failed.includes(idx))); await reload(); }
    else setMessage({ ok: false, text: t(`checks.api.${String(r.body.error || 'translation_unavailable').toLowerCase()}`) });
  }
  async function exportPdf() {
    await flush();
    setBusy('pdf');
    const r = await send(`${base}/pdf`, 'POST', {});
    setBusy(null);
    if (r.status === 200 && r.body.url) window.open(r.body.url, '_blank', 'noopener');
    else setMessage({ ok: false, text: t('drafts.error.load') });
  }
  async function addTerm(e) {
    e.preventDefault();
    const r = await send(`/api/projects/${projectId}/glossary`, 'POST', term);
    if (r.status === 201) { setTerm({ term_en: '', term_vi: '' }); await reload(); }
    else setMessage({ ok: false, text: t(r.body.fields?.term || 'glossary.error.term') });
  }
  async function removeTerm(en) {
    const r = await send(`/api/projects/${projectId}/glossary/${encodeURIComponent(en)}`, 'DELETE');
    if (r.status === 204 || r.status === 0) await reload();
  }

  const rights = { can_proofread: draft.can_proofread, can_confirm: draft.can_confirm };
  const paras = draft.paragraphs.map((p) => ({ ...p, target_text: texts[p.idx] ?? p.target_text }));
  const pv = progressView(paras);
  const strip = stripView(paras);
  const name = (r) => (locale === 'en' ? r.name_en : r.name_vi);
  const mismatched = new Set(draft.mismatches || []);
  const termsFor = (p) => (draft.glossary || []).filter((g) => p.source_text.toLowerCase().includes(g.term_en.toLowerCase()) && !String(p.target_text).toLowerCase().includes(g.term_vi.toLowerCase()));
  const pasteCount = splitParagraphs(source).length;
  const docOptions = [...drafts, ...choices.filter((c) => !drafts.some((d) => d.doc_code === c.doc_code))].map((d) => ({ value: d.doc_code, label: name(d) }));
  if (!docOptions.some((o) => o.value === docCode)) docOptions.push({ value: docCode, label: docCode });

  const intake = (
    <Panel aria-labelledby="bd-intake">
      <div className={styles.stack}>
        <h2 id="bd-intake" className={styles.panelTitle}>{draft.exists ? t('drafts.recreate') : t('drafts.empty.title')}</h2>
        <TextArea label={t('drafts.empty.paste')} lang="en" rows={8} value={source} onChange={(e) => setSource(e.target.value)} />
        <FileInput
          label={t('drafts.empty.docx')}
          buttonLabel={t('documents.upload.choose')}
          accept={DOCX}
          maxBytes={DOCX_MAX}
          tooLargeMessage={t('drafts.error.docx')}
          wrongTypeMessage={t('drafts.error.docx')}
          onSelect={(f) => create(f)}
          disabled={Boolean(busy)}
        />
        {consentVisible(draft.translation) ? <Checkbox label={t('drafts.consent')} checked={consent} onChange={(e) => setConsent(e.target.checked)} /> : null}
        {draft.translation.mode === 'none' ? <p className={styles.small}>{t('drafts.no_machine')}</p> : null}
        {draft.translation.mode === 'mock' ? <Notice tone="warning">{t('drafts.mock')}</Notice> : null}
        <div className={styles.actions}>
          <Button disabled={!pasteCount || Boolean(busy)} busy={busy === 'create'} onClick={() => create(null)}>
            {busy === 'create' ? t('drafts.translating', { n: '…', total: pasteCount }) : t('drafts.create')}
          </Button>
        </div>
      </div>
    </Panel>
  );

  const glossary = (
    <Panel as="aside" aria-labelledby="bd-glossary" className={styles.glossary}>
      <div className={styles.stackTight}>
        <h2 id="bd-glossary" className={styles.panelTitle}>{t('glossary.title')}</h2>
        {draft.glossary.length === 0 ? <p className={styles.small}>{t('glossary.empty')}</p> : (
          <ul className={cx(styles.plainList, styles.terms)}>
            {draft.glossary.map((g) => (
              <li key={g.term_en} className={styles.term}>
                <span><span lang="en">{g.term_en}</span> → <span lang="vi">{g.term_vi}</span></span>
                {draft.can_edit ? <Button variant="text" size="compact" onClick={() => removeTerm(g.term_en)}>{t('glossary.remove')}</Button> : null}
              </li>
            ))}
          </ul>
        )}
        {draft.can_edit ? (
          <form onSubmit={addTerm} className={styles.stackTight}>
            <TextField label={t('glossary.term_en')} lang="en" value={term.term_en} maxLength={120} onChange={(e) => setTerm((x) => ({ ...x, term_en: e.target.value }))} />
            <TextField label={t('glossary.term_vi')} lang="vi" value={term.term_vi} maxLength={120} onChange={(e) => setTerm((x) => ({ ...x, term_vi: e.target.value }))} />
            <div className={styles.actions}><Button type="submit" variant="outline" size="small">{t('glossary.add')}</Button></div>
          </form>
        ) : null}
      </div>
    </Panel>
  );

  return (
    <div className={styles.workspaceMain}>
      <PageHeader
        eyebrow={t('drafts.meta.title')}
        title={t('drafts.title')}
        lead={projectName}
        actions={<Select label={t('drafts.picker')} value={docCode} options={docOptions} onChange={(e) => router.push(`/projects/${projectId}/bilingual/${e.target.value}`)} />}
      />
      {message ? <Notice tone={message.ok ? 'success' : 'danger'}>{message.text}</Notice> : null}
      {!draft.exists ? (draft.can_edit ? intake : <Notice tone="info">{t('drafts.not_found')}</Notice>) : (
        <>
          <Notice tone={strip.ok ? 'success' : 'danger'} role="status"
            action={strip.ok ? <a href={`/projects/${projectId}/dossier`} className={styles.link}>{t('drafts.strip.link')}</a> : null}>
            {t(strip.key, strip.vars)}
          </Notice>
          <Panel aria-label={t('drafts.progress', { reviewed: pv.reviewed, total: pv.total })}>
            <div className={styles.row}>
              <ReadinessGauge className={styles.grow} label={t('drafts.progress', { reviewed: pv.reviewed, total: pv.total })} value={pv.pct} valueText={`${pv.reviewed} / ${pv.total}`} notCalculatedText="—" tone="neutral" />
              <div className={styles.actions}>
                <Button variant="outline" size="small" onClick={flush}>{t('drafts.save')}</Button>
                {showConfirm(rights, paras) ? <Button variant="secondary" size="small" onClick={() => setAsk({ kind: 'confirm' })}>{t('drafts.confirm')}</Button> : null}
                {draft.can_edit ? <Button size="small" onClick={exportPdf} disabled={busy === 'pdf'} busy={busy === 'pdf'}>{busy === 'pdf' ? t('drafts.exporting') : t('drafts.export')}</Button> : null}
                <Checkbox label={t('drafts.sync')} checked={sync} onChange={toggleSync} />
              </div>
            </div>
          </Panel>
          <div className={styles.panes}>
            <Panel padding="none" aria-label={t('drafts.col.target')} className={cx(styles.paras, !sync && styles.parasScroll)}>
              <div className={cx(styles.paraRow, styles.paraHead)} aria-hidden="true">
                <span>#</span><span>{t('drafts.col.source')}</span><span>{t('drafts.col.target')}</span>
              </div>
              {paras.map((p) => {
                const st = statusView(p);
                const off = termsFor(p);
                const state = saving[p.idx];
                return (
                  <div key={p.idx} className={cx(styles.paraRow, mismatched.has(p.idx) && styles.paraMismatch)}>
                    <span className={styles.small}>{p.idx}</span>
                    <div className={styles.stackTight}>
                      <span className={styles.paraLabel}>{t('drafts.col.source')}</span>
                      <p lang="en" className={styles.source}>{p.source_text}</p>
                    </div>
                    <div className={styles.stackTight}>
                      <TextArea
                        label={`${t('drafts.col.target')} ${p.idx}`}
                        lang="vi"
                        rows={Math.max(3, Math.ceil(p.source_text.length / 60))}
                        value={texts[p.idx] ?? ''}
                        readOnly={!draft.can_proofread}
                        onChange={(e) => type(p.idx, e.target.value)}
                        onBlur={() => { if (timers.current[p.idx]) { clearTimeout(timers.current[p.idx]); delete timers.current[p.idx]; save(p.idx, texts[p.idx] ?? ''); } }}
                      />
                      <div className={styles.paraMeta}>
                        <Badge tone={p.status === 'reviewed' ? 'success' : 'warning'} label={t(st.key, st.vars)} className={styles.wrapBadge} />
                        {state === 'saving' ? <span className={styles.small}>{t('drafts.saving')}</span> : state === 'saved' ? <span className={styles.small}>{t('drafts.saved')}</span> : null}
                        {canMarkProofread(p, rights) ? <Button variant="secondary" size="compact" onClick={() => proofread(p.idx)}>{t('drafts.proofread')}</Button> : null}
                        {!String(p.target_text).trim() && draft.can_edit && draft.translation.available ? (
                          <>
                            {failed.includes(p.idx) ? <span className={styles.danger}>{t('drafts.failed')}</span> : null}
                            <Button variant="outline" size="compact" onClick={() => retry(p.idx)}>{t('drafts.retry')}</Button>
                          </>
                        ) : null}
                      </div>
                      {state === 'error' ? (
                        <Notice tone="danger" action={<Button variant="outline" size="compact" onClick={() => save(p.idx, texts[p.idx] ?? '')}>{t('drafts.save_again')}</Button>}>
                          {t('drafts.save_error')}
                        </Notice>
                      ) : null}
                      {off.map((g) => <span key={g.term_en} className={cx(styles.awaiting, styles.checkItem)}>{t('glossary.mismatch', mismatchVars(g))}</span>)}
                    </div>
                  </div>
                );
              })}
            </Panel>
            {glossary}
          </div>
          {draft.can_edit ? (
            <Panel as="details" className={styles.details}>
              <summary className={styles.summary}>{t('drafts.recreate')}</summary>
              <div className={styles.detailsBody}>{intake}</div>
            </Panel>
          ) : null}
        </>
      )}
      <Dialog
        open={ask?.kind === 'confirm'}
        onClose={() => setAsk(null)}
        onConfirm={confirmAll}
        title={t('drafts.confirm')}
        confirmLabel={t('drafts.confirm')}
        cancelLabel={t('ui.cancel')}
      >
        <p className={styles.text}>{t('drafts.confirm.ask')}</p>
      </Dialog>
      <Dialog
        open={ask?.kind === 'recreate'}
        onClose={() => setAsk(null)}
        onConfirm={() => runCreate(ask?.file ?? null)}
        title={t('drafts.recreate')}
        confirmLabel={t('drafts.create')}
        cancelLabel={t('ui.cancel')}
        tone="danger"
      >
        <p className={styles.text}>{t('drafts.recreate.ask')}</p>
      </Dialog>
    </div>
  );
}
