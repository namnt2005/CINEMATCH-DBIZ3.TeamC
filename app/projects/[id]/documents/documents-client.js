'use client';
// SC-26 in the order of docs/screens/screen-spec-SC-26.md: title and segment (#3), A / B / C chips (#4, read-only view),
// groups by basis (#5–#7) with the awaiting label (Q1), template (#8), state (#9, the SC-27 labels), row actions (#10),
// differences by segment (#11), progress (#12) and the upload area (#13: client check, suggestion the user confirms,
// signed upload with progress, then record). Light v4 (E3 batch 2, G-PROJ): ui components and tokens only; rows
// become cards below 768 px. The upload keeps its order: upload-url → signed PUT → POST documents; a failed PUT
// stops before the POST, so no empty row is created (SC-26 §4 Error).
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT, useLocale } from '../../../../lib/i18n/client.js';
import { basisKey, stateKey, awaitingKey, templateView, progressView, uploadable } from '../../../../lib/documents/view.js';
import { checkUpload, suggestDocCode } from '../../../../lib/documents/input.js';
import { ProjectWorkspace } from '../project-nav.js';
import PageHeader from '../../../components/ui/page-header.js';
import Panel from '../../../components/ui/panel.js';
import Notice from '../../../components/ui/notice.js';
import Button from '../../../components/ui/button.js';
import Badge from '../../../components/ui/badge.js';
import Chip from '../../../components/ui/chip.js';
import Select from '../../../components/ui/select.js';
import FileInput from '../../../components/ui/file-input.js';
import ErrorState from '../../../components/ui/error-state.js';
import ReadinessGauge from '../../../components/ui/readiness-gauge.js';
import { cx } from '../../../components/ui/cx.js';
import styles from '../../projects.module.css';

const STATE_TONE = { present: 'success', needs_fix: 'warning', pending: 'warning', missing: 'danger' };
const ACCEPT = '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const date = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '');

function put(url, file, onProgress) {
  return new Promise((resolve) => {
    const x = new XMLHttpRequest();
    x.open('PUT', url);
    x.setRequestHeader('content-type', file.type);
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    x.onload = () => resolve(x.status >= 200 && x.status < 300);
    x.onerror = () => resolve(false);
    x.send(file);
  });
}
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  .then(async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) })).catch(() => ({ status: 0, body: {} }));

export default function DocumentsClient({ project, kit }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const projectId = project.project_id;
  const [file, setFile] = useState(null);
  const [target, setTarget] = useState('');
  const [progress, setProgress] = useState(null);
  const [message, setMessage] = useState(null);
  const [drag, setDrag] = useState(false);

  if (!kit) {
    return (
      <ProjectWorkspace t={t} projectId={projectId} current="documents" project={project}>
        <PageHeader eyebrow={t('documents.meta.title')} title={t('documents.title')} lead={project.project_name} />
        <ErrorState title={t('documents.error.load')} onRetry={() => router.refresh()} retryLabel={t('documents.retry')} />
      </ProjectWorkspace>
    );
  }
  const rows = kit.groups.flatMap((g) => g.rows);
  const targets = kit.editable ? rows.filter(uploadable) : [];
  const name = (r) => (locale === 'en' ? r.name_en : r.name_vi);
  const pv = progressView(kit.progress);

  function choose(f, forCode = null) {
    setMessage(null);
    if (!f) return;
    const check = checkUpload({ filename: f.name, content_type: f.type, size: f.size });
    if (!check.ok) { setFile(null); setMessage({ ok: false, text: `${t(Object.values(check.fields)[0])} ${t('documents.upload.limit')}` }); return; }
    setFile(f);
    setTarget(forCode || suggestDocCode(f.name, targets) || '');
  }
  async function upload() {
    if (!file || !target) return;
    setMessage(null);
    setProgress(0);
    const slot = await post(`/api/projects/${projectId}/documents/upload-url`, { doc_code: target, filename: file.name, content_type: file.type, size: file.size });
    const ok = slot.status === 200 && await put(slot.body.upload_url, file, setProgress);
    const rec = ok ? await post(`/api/projects/${projectId}/documents`, { doc_code: target, path: slot.body.path }) : null;
    setProgress(null);
    if (rec?.status === 201) {
      setFile(null); setTarget('');
      setMessage({ ok: true, text: t('documents.upload.done') });
      router.refresh();
    } else {
      const code = (rec || slot).body?.error;
      setMessage({ ok: false, text: code && code !== 'UPLOAD_MISSING' ? t(`checks.api.${code.toLowerCase()}`) : t('documents.upload.failed') });
    }
  }
  async function view(documentId) {
    const r = await fetch(`/api/documents/${documentId}/download`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    if (r?.url) window.open(r.url, '_blank', 'noopener');
  }
  // Upload / Replace on a row picks that row as the target and moves to the upload area (#13)
  function pickRow(code) {
    setTarget(code);
    const area = document.getElementById('dk-upload');
    area?.scrollIntoView({ block: 'center' });
    area?.focus();
  }
  const action = (r, a) => {
    if (a === 'view') return <Button key={a} variant="outline" size="compact" onClick={() => view(r.latest.document_id)}>{t('documents.action.view')}</Button>;
    if (a === 'upload' || a === 'replace') return <Button key={a} variant="secondary" size="compact" onClick={() => pickRow(r.doc_code)}>{t(`documents.action.${a}`)}</Button>;
    if (a === 'request') return <a key={a} href={`/requests?project=${projectId}`} className={styles.link}>{t('documents.action.request')}</a>;
    if (a === 'notice' || a === 'notice_view') return <a key={a} href={`/projects/${projectId}/provinces`} className={styles.link}>{t(`documents.action.${a}`)}</a>;
    return <a key={a} href={`/projects/${projectId}/bilingual/${r.doc_code}`} className={styles.link}>{t('documents.action.draft')}</a>;
  };

  return (
    <ProjectWorkspace t={t} projectId={projectId} current="documents" project={project}>
      <PageHeader
        eyebrow={t('documents.meta.title')}
        title={t('documents.title')}
        lead={<>{project.project_name} · {t('documents.segment', { segment: kit.segment })}</>}
      />
      <div role="group" aria-label={t('documents.chips')} className={styles.chipRow}>
        <span className={styles.small}>{t('documents.chips')}</span>
        {['A', 'B', 'C'].map((s) => (
          <Chip key={s} label={s} selected={kit.viewing_segment === s}
            onClick={() => router.push(s === kit.segment ? `/projects/${projectId}/documents` : `/projects/${projectId}/documents?segment=${s}`)} />
        ))}
      </div>
      {kit.viewing_segment !== kit.segment ? <Notice tone="warning">{t('documents.viewing', { viewing: kit.viewing_segment, segment: kit.segment })}</Notice> : null}
      {message ? <Notice tone={message.ok ? 'success' : 'danger'}>{message.text}</Notice> : null}
      <Panel aria-label={t('documents.progress', { present: pv.present, total: pv.total })}>
        <div className={styles.stackTight}>
          <ReadinessGauge label={t('documents.progress', { present: pv.present, total: pv.total })} value={pv.pct} valueText={`${pv.present} / ${pv.total}`} notCalculatedText="—" tone="neutral" />
          <a href={`/projects/${projectId}/dossier`} className={styles.link}>{t('documents.progress.link')}</a>
        </div>
      </Panel>
      {kit.groups.map((g) => (
        <Panel key={g.basis} aria-labelledby={`dk-${g.basis}`}>
          <div className={styles.stackTight}>
            <h2 id={`dk-${g.basis}`} className={styles.panelTitle}>{t(basisKey(g.basis))}</h2>
            <ul className={styles.plainList}>
              {g.rows.map((r) => {
                const tpl = templateView(r.template_url);
                return (
                  <li key={r.doc_code} id={r.doc_code} className={styles.docRow}>
                    <div className={styles.memberName}>
                      <strong className={styles.docName}>{name(r)}</strong>
                      <span className={styles.small}>
                        {t(basisKey(r.basis))}{awaitingKey(r) ? <> · <span className={styles.awaiting}>{t(awaitingKey(r))}</span></> : null}
                      </span>
                      {tpl.href ? <a href={tpl.href} className={styles.link}>{t('documents.template.download')}</a> : tpl.pendingKey ? <span className={styles.small}>{t(tpl.pendingKey)}</span> : null}
                    </div>
                    <div className={styles.stackTight}>
                      <Badge tone={STATE_TONE[r.state] || 'danger'} label={t(stateKey(r.state))} className={styles.badgeStart} />
                      {r.latest ? <span className={styles.small}>{t('documents.version', { version: r.latest.version, date: date(r.latest.uploaded_at) })}{r.versions > 1 ? ` · ${t('documents.versions')}: ${r.versions}` : ''}</span> : null}
                    </div>
                    <div className={styles.actions}>{r.actions.map((a) => action(r, a))}</div>
                  </li>
                );
              })}
            </ul>
          </div>
        </Panel>
      ))}
      {kit.location_note ? <Notice tone="info">{t('documents.location_note')}</Notice> : null}
      {kit.editable ? (
        <Panel aria-labelledby="dk-upload-title">
          <div id="dk-upload" tabIndex={-1} className={cx(styles.stack, styles.uploadArea)}>
            <h2 id="dk-upload-title" className={styles.panelTitle}>{t('documents.upload.area')}</h2>
            <div
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); choose(e.dataTransfer.files?.[0], target || null); }}
              className={cx(styles.dropZone, drag && styles.dropZoneOn)}
            >
              <FileInput
                label={t('documents.upload.limit')}
                buttonLabel={t('documents.upload.choose')}
                accept={ACCEPT}
                wrongTypeMessage={`${t('documents.error.type')} ${t('documents.upload.limit')}`}
                onSelect={(f) => choose(f, target || null)}
              />
            </div>
            {file ? (
              <div className={styles.stackTight}>
                <span className={styles.text}>{file.name}</span>
                {target && suggestDocCode(file.name, targets) === target ? <Notice tone="info">{t('documents.upload.suggest', { document: name(rows.find((r) => r.doc_code === target)) })}</Notice> : null}
                <Select
                  label={t('documents.upload.pick')}
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  placeholder="—"
                  options={targets.map((r) => ({ value: r.doc_code, label: name(r) }))}
                />
                {progress !== null ? (
                  <span role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={t('documents.upload.progress')} className={styles.progress}>
                    <span className={styles.progressFill} style={{ '--progress': `${progress}%` }} />
                  </span>
                ) : null}
                <div className={styles.actions}>
                  <Button onClick={upload} disabled={!target || progress !== null} busy={progress !== null}>{t('documents.upload.confirm')}</Button>
                </div>
              </div>
            ) : null}
          </div>
        </Panel>
      ) : null}
      <Panel as="details" className={styles.details}>
        <summary className={styles.summary}>{t('documents.differences')}</summary>
        <ul className={styles.diffList}>
          {kit.differences.map((d) => <li key={`${d.segment}-${d.requirement_code}`}><strong>{d.segment}</strong> · {locale === 'en' ? d.label_en : d.label_vi} — {t(d.needed ? 'documents.differences.needed' : 'documents.differences.not_needed')}</li>)}
        </ul>
      </Panel>
    </ProjectWorkspace>
  );
}
