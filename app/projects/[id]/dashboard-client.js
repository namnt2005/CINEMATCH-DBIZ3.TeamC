'use client';
// SC-12, in the order of docs/screens/screen-spec-SC-12.md: sidebar (#2) → name, segment, organisation (#3) →
// shoot date and countdown (#4) → overall readiness (#5) → one card per shown gauge with its next step and
// button (#6–#9); then the Empty, Error and Success states. The deadline strip (#10) comes from the M2 timeline
// (SR-173, M2 D13); recent activity (#11) is not built yet; the consultation line (#12) opens SC-33 with project=.
// Nothing is computed here (BR-001, SR-052): numbers come from dashboard-view.js; a gauge without a score shows —
// (SR-054), and Logistics shows — with Phase 2. Light v4 (E3 batch 2, G-PROJ).
import { useState } from 'react';
import { useLocale, useT } from '../../../lib/i18n/client.js';
import { nextStepText } from '../../../lib/readiness/next-steps.js';
import { fromApiReadiness } from '../../../lib/db/project-shape.js';
import { shootLine } from '../projects-view.js';
import { gaugeLabels, gaugeCards, overall } from './dashboard-view.js';
import { ProjectWorkspace } from './project-nav.js';
import { stripView, vnDate } from '../../../lib/licensing/view.js';
import PageHeader from '../../components/ui/page-header.js';
import Panel from '../../components/ui/panel.js';
import Notice from '../../components/ui/notice.js';
import Button from '../../components/ui/button.js';
import Badge from '../../components/ui/badge.js';
import ReadinessGauge from '../../components/ui/readiness-gauge.js';
import styles from '../projects.module.css';

const NOT_SCORED = '—';

function GaugeCard({ card, row, documentTypes }) {
  const t = useT();
  const locale = useLocale();
  const sentence = row ? nextStepText(t, card.gauge, row, documentTypes, locale) : null;
  return (
    <li>
      <div className={styles.gaugeCard}>
        <ReadinessGauge
          label={card.label}
          value={card.score === null ? null : Math.round(card.score)}
          notCalculatedText={NOT_SCORED}
        />
        {card.counted ? null : <p className={styles.gaugeNote}>{t('dashboard.not_counted')}</p>}
        {card.notReported ? <p className={styles.gaugeNote}>{t('dashboard.not_reported')}</p> : null}
        {sentence ? (
          <p className={styles.nextText}>
            <span className={styles.nextLabel}>{t('dashboard.next_label')}</span>
            {sentence}
          </p>
        ) : null}
        {card.button.href ? <a href={card.button.href} className={styles.link}>{t(card.button.label)}</a> : null}
        {card.compareHref ? <a href={card.compareHref} className={styles.link}>{t('dashboard.compare_shortlist')}</a> : null}
        {card.button.phase2 ? <Badge tone="neutral" label={t('dashboard.phase2')} className={styles.badgeStart} /> : null}
      </div>
    </li>
  );
}

export default function DashboardClient({ project, requirements, documentTypes, today, created, timeline = null }) {
  const t = useT();
  const locale = useLocale();
  const [row, setRow] = useState(project.readinessFailed ? null : project.readiness);
  const [retrying, setRetrying] = useState(false);
  const labels = gaugeLabels(requirements, project.segment, locale);
  const cards = gaugeCards(row, labels, project.project_id);
  const total = overall(row);
  const date = shootLine(project.shoot_date, today, 'dashboard.shoot');
  const strip = stripView(timeline);

  async function retry() {
    setRetrying(true);
    const res = await fetch(`/api/projects/${project.project_id}/readiness`).catch(() => null);
    setRetrying(false);
    if (res?.ok) setRow(fromApiReadiness(await res.json()));
  }

  const lead = (
    <span className={styles.stackTight}>
      <span>{t('router.segment_label', { letter: project.segment })}{project.organisation ? ` · ${project.organisation}` : ''}</span>
      <span>
        {t(date.key, date.vars)}
        {project.shoot_date || project.stage === 'archived' ? null : <> · <a href={`/projects/${project.project_id}/settings`} className={styles.link}>{t('dashboard.shoot.set')}</a></>}
      </span>
    </span>
  );

  return (
    <ProjectWorkspace t={t} projectId={project.project_id} current="overview" project={project}>
      {created ? <Notice tone="success" role="status">{t('projects.created', { name: project.project_name })}</Notice> : null}
      {project.stage === 'archived' ? <Notice tone="info">{t('dashboard.archived')}</Notice> : null}
      <PageHeader title={project.project_name} lead={lead} />

      {strip ? (
        <Notice tone={strip.passed ? 'danger' : 'warning'}>
          <a href={`/projects/${project.project_id}/timeline`} className={styles.strip}>{t(strip.key, { date: vnDate(strip.date), days: strip.days })}</a>
        </Notice>
      ) : null}

      <Panel aria-label={t('dashboard.overall')} className={styles.overall}>
        {total.error ? (
          <Notice
            title={t('dashboard.overall')}
            tone="danger"
            role="alert"
            action={<Button variant="outline" size="small" onClick={retry} busy={retrying}>{retrying ? t('dashboard.loading') : t(total.retry)}</Button>}
          >
            {t(total.error)}
          </Notice>
        ) : (
          <>
            <ReadinessGauge label={t('dashboard.overall')} value={total.value} notCalculatedText={NOT_SCORED} />
            <p className={styles.small}>{t(total.note.key, total.note.vars)}</p>
          </>
        )}
      </Panel>

      <ul className={styles.gauges}>
        {cards.map(card => <GaugeCard key={card.gauge} card={card} row={row} documentTypes={documentTypes} />)}
      </ul>
      <div className={styles.actions}>
        <Button variant="outline" href={`/consult?project=${project.project_id}`}>{t('dashboard.consultation')}</Button>
      </div>
    </ProjectWorkspace>
  );
}
