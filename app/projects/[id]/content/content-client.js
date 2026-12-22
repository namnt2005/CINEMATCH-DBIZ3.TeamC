'use client';
// SC-48 for a project: the latest saved check with the passages of the project's own text, each finding with the text of
// the rule revision it cites (BR-008), *Mark reviewed* with an optional note for owner and edit members (FR-014), and
// *Re-check with the new rules* when the rule set has changed (Q3). Every text from lib/i18n. Light v4 (E3 batch 2,
// G-PROJ): the project workspace, the SC-48 finding cards and ui components only.
import { useState } from 'react';
import { useT } from '../../../../lib/i18n/client.js';
import { ProjectWorkspace } from '../project-nav.js';
import FindingCard from '../../../pre-check/finding-card.js';
import PageHeader from '../../../components/ui/page-header.js';
import Notice from '../../../components/ui/notice.js';
import Button from '../../../components/ui/button.js';
import Badge from '../../../components/ui/badge.js';
import TextArea from '../../../components/ui/text-area.js';
import EmptyState from '../../../components/ui/empty-state.js';
import styles from '../../projects.module.css';

const vnDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');

function Review({ finding, onDone }) {
  const t = useT();
  const [note, setNote] = useState(finding.reviewer_note || '');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  async function review() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/content-findings/${finding.finding_id}/review`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ note }) }).catch(() => null);
    setBusy(false);
    if (res?.ok) onDone(await res.json());
    else setError(t(res?.status === 422 ? 'content.error.note' : 'content.failed'));
  }
  return (
    <div className={styles.reviewBox}>
      <TextArea label={t('content.note.label')} rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className={styles.actions}>
        <Button variant="secondary" size="small" onClick={review} busy={busy}>{t('content.review')}</Button>
      </div>
      {error ? <Notice tone="danger" role="alert">{error}</Notice> : null}
    </div>
  );
}

export default function ContentClient({ project, initial }) {
  const t = useT();
  const [run, setRun] = useState(initial);
  const canEdit = ['owner', 'edit'].includes(project.permission) && project.stage !== 'archived';
  const done = (out) => setRun((r) => ({ ...r, findings: r.findings.map((f) => (f.finding_id === out.finding_id ? { ...f, ...out } : f)) }));
  return (
    <ProjectWorkspace t={t} projectId={project.project_id} current="content" project={project}>
      <PageHeader
        eyebrow={t('content.title')}
        title={project.project_name}
        lead={run.run_id ? t('content.run', { version: run.rule_version, date: vnDate(run.run_at) }) : null}
      />
      {!run.run_id ? (
        <EmptyState
          title={t('content.title')}
          text={t('content.none')}
          action={<Button href="/pre-check">{t('content.start')}</Button>}
        />
      ) : (
        <>
          {run.current === false ? (
            <Notice tone="warning" role="status" action={<Button href="/pre-check" variant="secondary" size="small">{t('content.recheck')}</Button>}>
              {t('content.outdated')}
            </Notice>
          ) : null}
          {!canEdit ? <Notice tone="info">{t('content.view_only')}</Notice> : null}
          <ul className={styles.findings}>
            {run.findings.map((f) => (
              <FindingCard key={f.finding_id} finding={f}>
                <div className={styles.findingStatus}>
                  <Badge tone={f.finding_status === 'reviewed' ? 'success' : 'warning'} label={t(`content.status.${f.finding_status}`)} />
                  {f.reviewer_note ? <span className={styles.small}>{f.reviewer_note}</span> : null}
                </div>
                {canEdit && f.finding_status !== 'reviewed' ? <Review finding={f} onDone={done} /> : null}
              </FindingCard>
            ))}
          </ul>
        </>
      )}
      <p className={styles.small}>{t('precheck.disclaimer')}</p>
    </ProjectWorkspace>
  );
}
