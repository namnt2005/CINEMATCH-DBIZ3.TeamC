import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getSession } from '../../lib/auth/session.js';
import { listConsultations } from '../../lib/db/consultations.js';
import { getProject } from '../../lib/db/projects.js';
import { getI18n } from '../../lib/i18n/server.js';
import { ProjectWorkspace } from '../projects/[id]/project-nav.js';
import ConsultationForm from './consultation-form.js';
import { plain } from '../projects/plain.js';
import styles from '../projects/projects.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('consult.meta.title')} · CINEMATCH` };
}

/**
 * SC-33 Consultation request (/consult), M7 FR-005 as reshaped by BR-005. Signed-in accounts only (SR-364).
 * Opened from a project (?project=, X-05) the page keeps project= through the sign-in and shows the project
 * workspace with *VFDA consultation* selected; the request itself does not change (the API has no project field).
 */
export default async function ConsultPage({ searchParams }) {
  const projectId = typeof searchParams?.project === 'string' ? searchParams.project : null;
  const here = projectId ? `/consult?project=${encodeURIComponent(projectId)}` : '/consult';
  const session = await getSession({ headers: headers() });
  if (!session.isAuthenticated || !session.userId) redirect(`/login?next=${encodeURIComponent(here)}`);
  const { requests } = await listConsultations(session).catch(() => ({ requests: [] }));
  const form = <ConsultationForm initialRequests={plain(requests)} />;
  const project = projectId ? await getProject(session, projectId).catch(() => null) : null;
  if (!project) return <main className={styles.page}>{form}</main>;
  const { t } = await getI18n();
  const shown = { project_name: project.project_name, segment: project.segment, permission: project.permission };
  return <ProjectWorkspace t={t} projectId={project.project_id} current="consult" project={shown}>{form}</ProjectWorkspace>;
}
