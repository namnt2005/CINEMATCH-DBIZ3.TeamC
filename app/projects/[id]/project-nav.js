// Project sidebar of SC-12, SC-13, SC-25, SC-26–SC-29, SC-32 and the project content check (#2), in the order of
// X-05 (docs/design/integration-plan.md §6): Overview · Content check · Dossier · Document kit · Bilingual drafts ·
// Deadline · Locations · Partners · Provinces · VFDA consultation · Settings. Locations, Partners and the
// consultation keep project= (handoff §5). Look of the SC-12 frame 85:22839: a panel with the eyebrow, the project
// name, segment and role, then the items. Works on the server and in the browser (t is passed in).
import Panel from '../../components/ui/panel.js';
import UiProjectNav from '../../components/ui/project-nav.js';
import WorkspaceShell from '../../components/ui/workspace-shell.js';
import styles from '../projects.module.css';

const ITEMS = [
  ['overview', (id) => `/projects/${id}`, 'dashboard.nav.overview'],
  ['content', (id) => `/projects/${id}/content`, 'dashboard.nav.content'],
  ['dossier', (id) => `/projects/${id}/dossier`, 'dashboard.nav.dossier_short'],
  ['documents', (id) => `/projects/${id}/documents`, 'dashboard.nav.documents'],
  ['drafts', (id) => `/projects/${id}/bilingual/A13_SCRIPT_VI`, 'dashboard.nav.bilingual'],
  ['timeline', (id) => `/projects/${id}/timeline`, 'dashboard.nav.deadline'],
  ['locations', (id) => `/locations?project=${id}`, 'dashboard.nav.locations'],
  ['partners', (id) => `/partners?project=${id}`, 'dashboard.nav.partners'],
  ['provinces', (id) => `/projects/${id}/provinces`, 'notices.nav'],
  ['consult', (id) => `/consult?project=${id}`, 'dashboard.nav.consult'],
  ['settings', (id) => `/projects/${id}/settings`, 'dashboard.nav.settings']
];

/** The items with their hrefs (X-05); `current` is the name of the open section. */
export function projectNavItems(t, projectId) {
  return ITEMS.map(([name, href, key]) => ({ name, href: href(projectId), label: t(key) }));
}

/**
 * @param {{ t: Function, projectId: string, current?: string,
 *           project?: { project_name?: string, segment?: string, permission?: string } }} props
 */
export default function ProjectNav({ t, projectId, current, project }) {
  const items = projectNavItems(t, projectId);
  const active = items.find((i) => i.name === current)?.href;
  const meta = [
    project?.segment ? t('router.segment_label', { letter: project.segment }) : null,
    project?.permission ? t(`projects.permission.${project.permission}`) : null
  ].filter(Boolean).join(' · ');
  return (
    <Panel as="div" padding="none" className={styles.sidebar}>
      <div className={styles.sidebarHead}>
        <a href="/projects" className={styles.back}>{t('dashboard.nav.back')}</a>
        <p className={styles.eyebrow}>{t('dashboard.nav.eyebrow')}</p>
        {project?.project_name ? <p className={styles.sidebarName}>{project.project_name}</p> : null}
        {meta ? <p className={styles.sidebarMeta}>{meta}</p> : null}
      </div>
      <UiProjectNav items={items} current={active} label={t('dashboard.nav')} vertical className={styles.sidebarNav} />
    </Panel>
  );
}

/** WorkspaceShell with the project sidebar: a column at ≥ 1280 px, above the content below. */
export function ProjectWorkspace({ t, projectId, current, project, children }) {
  return (
    <main>
      <WorkspaceShell nav={<ProjectNav t={t} projectId={projectId} current={current} project={project} />}>
        <div className={styles.workspaceMain}>{children}</div>
      </WorkspaceShell>
    </main>
  );
}
