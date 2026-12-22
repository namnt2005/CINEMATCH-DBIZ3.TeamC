'use client';
// SC-29 in the order of docs/screens/screen-spec-SC-29.md: first shooting day (#3) and buffer (#4) — owner and edit only —,
// the recommended submission date card (#5, the most prominent, D8 wording), the milestones as a vertical list with a
// table alternative (#6, #7, #10), both paths (#8, #9), the holiday band (#11) and the basis line (#12). Recomputed on
// read by the server (the same function as SC-12 and SC-27, SR-173). Reminders (#13) are not built.
// Light v4 (E3 batch 2, G-PROJ): ui Timeline + DataTable, tokens only; dates and days come from lib/licensing/view.js.
import { useState } from 'react';
import { useT } from '../../../../lib/i18n/client.js';
import { ProjectWorkspace } from '../project-nav.js';
import { recommendedCard, timelineRows, milestoneStates, holidayBands, vnDate } from '../../../../lib/licensing/view.js';
import { BUFFER_CHOICES } from '../../../../lib/projects/input.js';
import PageHeader from '../../../components/ui/page-header.js';
import Panel from '../../../components/ui/panel.js';
import Notice from '../../../components/ui/notice.js';
import Button from '../../../components/ui/button.js';
import Select from '../../../components/ui/select.js';
import TextField from '../../../components/ui/text-field.js';
import FormRow from '../../../components/ui/form-row.js';
import Timeline from '../../../components/ui/timeline.js';
import DataTable from '../../../components/ui/data-table.js';
import EmptyState from '../../../components/ui/empty-state.js';
import { cx } from '../../../components/ui/cx.js';
import styles from '../../projects.module.css';

const MISSED = new Set(['recommended', 'latest']);

/** Timeline items from the server's rows: past dates are done (or passed, for the two submission dates); the first future date is the next one. */
function axisItems(t, rows) {
  const next = rows.find((r) => r.days >= 0)?.key;
  return rows.map((r) => ({
    id: r.key,
    date: vnDate(r.date),
    dateTime: r.date,
    label: t(`timeline.milestone.${r.key}`),
    note: `${t('timeline.table.days')}: ${r.days}`,
    state: r.days < 0 ? (MISSED.has(r.key) ? 'late' : 'done') : r.key === next ? 'current' : 'upcoming'
  }));
}

export default function TimelineClient({ project, initial }) {
  const t = useT();
  const [timeline, setTimeline] = useState(initial);
  const [message, setMessage] = useState(null);
  const canEdit = ['owner', 'edit'].includes(project.permission) && project.stage !== 'archived';

  async function change(fields) {
    const res = await fetch(`/api/projects/${project.project_id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(fields) }).catch(() => null);
    if (!res?.ok) { setMessage({ ok: false, text: t('timeline.failed') }); return; }
    const next = await fetch(`/api/projects/${project.project_id}/timeline`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (next) setTimeline(next);
    setMessage({ ok: true, text: t('timeline.saved') });
  }

  const card = recommendedCard(timeline);
  const rows = timelineRows(timeline);
  const stateLabels = { done: t('timeline.state.done'), current: t('timeline.state.next'), upcoming: t('timeline.state.upcoming'), late: t('timeline.state.late') };
  const columns = [
    { key: 'milestone', label: t('timeline.table.milestone'), render: (r) => t(`timeline.milestone.${r.key}`) },
    { key: 'date', label: t('timeline.table.date'), render: (r) => vnDate(r.date) },
    { key: 'days', label: t('timeline.table.days'), align: 'end', render: (r) => <span className={r.days < 0 ? styles.danger : undefined}>{r.days}</span> }
  ];
  return (
    <ProjectWorkspace t={t} projectId={project.project_id} current="timeline" project={project}>
      <PageHeader eyebrow={t('timeline.meta.title')} title={t('timeline.title')} lead={project.project_name} />
      {!timeline ? <Notice tone="danger" title={t('timeline.failed')} /> : !timeline.applies ? <Notice tone="info">{t('timeline.segment_c')}</Notice> : (
        <>
          <Panel aria-label={t('timeline.shoot.label')}>
            <FormRow columns={2}>
              <TextField
                label={t('timeline.shoot.label')}
                type="date"
                disabled={!canEdit}
                defaultValue={timeline.shoot_date || ''}
                onChange={(e) => e.target.value && change({ shoot_date: e.target.value })}
              />
              <Select
                label={t('timeline.buffer.label')}
                disabled={!canEdit}
                value={String(timeline.buffer_days)}
                onChange={(e) => change({ buffer_days: Number(e.target.value) })}
                options={BUFFER_CHOICES.map((n) => ({ value: String(n), label: t('timeline.buffer.days', { n }) }))}
              />
            </FormRow>
          </Panel>
          {message ? <Notice tone={message.ok ? 'success' : 'danger'}>{message.text}</Notice> : null}
          {!card ? <EmptyState title={t('timeline.recommended.title')} text={t('timeline.empty.no_date')} /> : (
            <>
              <Panel padding="large" aria-labelledby="recommended" className={cx(styles.recommended, card.passed && styles.recommendedPassed)}>
                <div className={styles.stackTight}>
                  <h2 id="recommended" className={styles.eyebrowText}>{t(card.titleKey)}</h2>
                  <p className={styles.bigDate}><time dateTime={card.date}>{vnDate(card.date)}</time></p>
                  <p role={card.passed ? 'alert' : undefined} className={styles.text}>{t(card.lineKey, { days: card.days })}</p>
                  {card.passed ? <div className={styles.actions}><Button href={`/consult?project=${project.project_id}`} variant="secondary" size="small">{t('timeline.consult')}</Button></div> : null}
                  <p className={styles.small}>{t('timeline.latest.line', { date: vnDate(timeline.latest) })}</p>
                </div>
              </Panel>
              <Panel aria-labelledby="paths">
                <div className={styles.stackTight}>
                  <h2 id="paths" className={styles.panelTitle}>{t('timeline.paths.title')}</h2>
                  <p className={styles.text}>{t('timeline.path.smooth', { submit: vnDate(timeline.smooth.submit), result: vnDate(timeline.smooth.result_by) })}</p>
                  <p className={styles.text}>{t('timeline.path.resubmission', { result: vnDate(timeline.resubmission.result_by_worst) })}</p>
                  {holidayBands(timeline).map((h) => (
                    <Notice key={h.from} tone="warning" role="none">
                      {t('timeline.holiday.band', { name: h.name, from: vnDate(h.from), to: vnDate(h.to) })}{h.expectedKey ? ` · ${t(h.expectedKey)}` : ''}
                    </Notice>
                  ))}
                </div>
              </Panel>
              <Panel aria-labelledby="milestones">
                <div className={styles.stack}>
                  <h2 id="milestones" className={styles.panelTitle}>{t('timeline.milestones.title')}</h2>
                  <Timeline items={axisItems(t, rows)} label={t('timeline.milestones.title')} stateLabels={stateLabels} />
                  {milestoneStates(timeline).filter((m) => !m.date).length ? (
                    <ul className={styles.diffList}>
                      {milestoneStates(timeline).filter((m) => !m.date).map((m) => <li key={m.key}>{t(`timeline.milestone.${m.key}`)} — {t(m.stateKey)}</li>)}
                    </ul>
                  ) : null}
                  <details className={styles.details}>
                    <summary className={styles.summary}>{t('timeline.table.show')}</summary>
                    <div className={styles.detailsBody}>
                      <DataTable columns={columns} rows={rows} rowKey="key" caption={t('timeline.milestones.title')} captionHidden />
                    </div>
                  </details>
                </div>
              </Panel>
            </>
          )}
        </>
      )}
      <p className={styles.small}>{t('timeline.basis')}</p>
    </ProjectWorkspace>
  );
}
