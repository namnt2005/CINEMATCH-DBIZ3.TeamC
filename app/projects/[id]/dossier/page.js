import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getSession } from '../../../../lib/auth/session.js';
import { getProject } from '../../../../lib/db/projects.js';
import { getDossier } from '../../../../lib/db/dossier.js';
import { getI18n } from '../../../../lib/i18n/server.js';
import { stateView } from '../../../../lib/dossier/check.js';
import { ProjectWorkspace } from '../project-nav.js';
import DossierDeadline from './dossier-deadline.js';
import ProjectNotFound from '../project-not-found.js';
import PageHeader from '../../../components/ui/page-header.js';
import Panel from '../../../components/ui/panel.js';
import Notice from '../../../components/ui/notice.js';
import Button from '../../../components/ui/button.js';
import Badge from '../../../components/ui/badge.js';
import DataTable from '../../../components/ui/data-table.js';
import ReadinessGauge from '../../../components/ui/readiness-gauge.js';
import styles from '../../projects.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('dossier.meta.title')} · CINEMATCH` };
}

// Status is always icon plus words (SR-082); the tone only repeats it.
const STATE_TONE = { present: 'success', needs_fix: 'warning', pending: 'warning', missing: 'danger' };
const time = (iso) => (iso ? `${String(iso).slice(11, 16)} ${String(iso).slice(0, 10).split('-').reverse().join('/')}` : '');

/**
 * SC-27 Article 13 dossier completeness check (/projects/[id]/dossier), M2 FR-008..FR-010, BR-005: project members.
 * Light v4 (E3 batch 2, G-PROJ): the four components a–d in a DataTable, which becomes stacked cards below 768 px
 * (SC-27 §8); the verdict is a role="status" region; nothing is computed here (lib/dossier/check.js).
 */
export default async function DossierPage({ params }) {
  const session = await getSession({ headers: headers() });
  if (!session.isAuthenticated || !session.userId) redirect(`/login?next=${encodeURIComponent(`/projects/${params.id}/dossier`)}`);
  const { t, locale } = await getI18n();
  const project = await getProject(session, params.id).catch(() => null);
  if (!project) return <ProjectNotFound t={t} />;
  const d = await getDossier(session, params.id).catch(() => null);
  const rerun = `/projects/${params.id}/dossier`;
  // M5: a file is viewed and uploaded on SC-26 (T026); the Vietnamese version is drafted on SC-28 (T046)
  const href = (c) => (c.action === 'dossier.action.view_request' ? `/requests?project=${params.id}`
    : c.action === 'dossier.action.draft_vi' ? `/projects/${params.id}/bilingual/A13_SCRIPT_VI`
    : ['dossier.action.view_file', 'dossier.action.template'].includes(c.action) ? `/projects/${params.id}/documents#${c.doc_code}` : null);
  const columns = [
    {
      key: 'component',
      label: t('dossier.col.component'),
      render: (c) => (
        <span className={styles.memberName}>
          <span><strong>{c.letter}.</strong> {locale === 'en' ? c.name_en : c.name_vi}</span>
          {c.form ? <span className={styles.small}>{t(c.form)}</span> : null}
        </span>
      )
    },
    {
      key: 'state',
      label: t('dossier.col.state'),
      render: (c) => {
        const s = stateView(c.state);
        return (
          <span className={styles.stackTight}>
            <span className={styles.stateLine}><span aria-hidden="true">{s.icon}</span><Badge tone={STATE_TONE[c.state] || 'danger'} label={t(s.key)} /></span>
            {c.reason ? <span className={styles.small}>{t(c.reason)}</span> : null}
          </span>
        );
      }
    },
    {
      key: 'details',
      label: t('dossier.col.details'),
      render: (c) => (
        <span className={styles.checkDetails}>
          <span className={styles.nextLabel}>{t('dossier.auto.title')}</span>
          {c.auto_checked.map((k) => <span key={k} className={styles.checkItem}>{t(k)}</span>)}
          <span className={styles.nextLabel}>{t('dossier.person.title')}</span>
          {c.needs_person.map((k) => <span key={k} className={styles.checkItem}>{t(k)}</span>)}
        </span>
      )
    },
    {
      key: 'action',
      label: t('dossier.col.action'),
      render: (c) => {
        const link = href(c);
        return (
          <span className={styles.stackTight}>
            {link ? <a href={link} className={styles.link}>{t(c.action)}</a> : <span className={styles.small}>{t(c.action)} · {t('dossier.soon')}</span>}
            {c.action === 'dossier.action.template' ? <span className={styles.small}>{t('dossier.template_pending')}</span> : null}
          </span>
        );
      }
    }
  ];
  return (
    <ProjectWorkspace t={t} projectId={params.id} current="dossier" project={project}>
      <PageHeader
        eyebrow={t('dossier.meta.title')}
        title={t('dossier.title')}
        lead={<>{project.project_name}{d?.checked_at ? <> · {t('dossier.basis', { time: time(d.checked_at) })}</> : null}</>}
      />
      {!d ? (
        <Notice tone="danger" title={t('dossier.error')} action={<Button href={rerun} variant="secondary" size="small">{t('dossier.rerun')}</Button>} />
      ) : !d.applies ? (
        <Notice tone="info">{t('dossier.segment_c')}</Notice>
      ) : (
        <>
          <Panel className={styles.overall} aria-label={t('dossier.progress', { present: d.present })}>
            <ReadinessGauge
              label={t('dossier.progress', { present: d.present })}
              value={d.completeness_pct}
              valueText={`${d.present} / 4`}
              notCalculatedText="—"
              tone="neutral"
            />
            <Notice tone={d.verdict === 'complete' ? 'success' : 'danger'} role="status">{t(`dossier.verdict.${d.verdict}`)}</Notice>
          </Panel>
          <DataTable columns={columns} rows={d.components} rowKey="doc_code" caption={t('dossier.title')} captionHidden />
          <DossierDeadline projectId={params.id} />
        </>
      )}
      <Panel tone="sand" aria-labelledby="where">
        <div className={styles.stackTight}>
          <h2 id="where" className={styles.panelTitle}>{t('dossier.where.title')}</h2>
          <p className={styles.text}>{t('dossier.where.text')}</p>
        </div>
      </Panel>
      <div className={styles.actions}>
        <Button href={rerun} variant="outline">{t('dossier.rerun')}</Button>
      </div>
      <p className={styles.small}>{t('dossier.disclaimer')}</p>
    </ProjectWorkspace>
  );
}
