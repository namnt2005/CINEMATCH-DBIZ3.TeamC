import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { getSession } from '../../../../lib/auth/session.js';
import { getI18n } from '../../../../lib/i18n/server.js';
import { getProfile } from '../../../../lib/db/partners.js';
import { listProjects } from '../../../../lib/db/projects.js';
import { isSlug } from '../../../../lib/api/partners.js';
import { eligibleProjects } from '../../../requests/request-view.js';
import { projectParam, withProject, loginHref } from '../../project-param.js';
import { projectContext } from '../../project-context.js';
import { ProjectWorkspace } from '../../../projects/[id]/project-nav.js';
import RequestForm from './request-form.js';
import styles from '../../partners.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('requests.form.title')} · CINEMATCH` };
}

/**
 * SC-23 Send collaboration request (/partners/[slug]/request), M4 FR-012: producers of a project; guests sign in
 * first. project= (X-05) survives the sign-in, pre-selects that project when it is eligible and shows the workspace.
 */
export default async function SendRequestPage({ params, searchParams }) {
  if (!isSlug(params.slug)) notFound();
  const projectId = projectParam(searchParams);
  const session = await getSession({ headers: headers() });
  if (!session.isAuthenticated || !session.userId) redirect(loginHref(withProject(`/partners/${params.slug}/request`, projectId)));
  const { t } = await getI18n();
  const profile = await getProfile(session, params.slug).catch((e) => (e?.code === 'NOT_FOUND' ? null : Promise.reject(e)));
  if (!profile) notFound();
  const [listed, project] = await Promise.all([
    session.role === 'member' ? listProjects(session).catch(() => ({ projects: [] })) : { projects: [] },
    projectContext(session, projectId)
  ]);
  const projects = eligibleProjects(listed.projects || []);
  const form = (
    <RequestForm
      org={{ org_id: profile.public.org_id, slug: profile.public.slug, org_name: profile.public.org_name, service_groups: profile.public.service_groups,
        provinces: profile.public.provinces, verified: profile.public.verified, verified_at: profile.public.verified_at ? String(profile.public.verified_at) : null,
        art13_eligible: profile.public.art13_eligible, active: profile.public.active, working_languages: profile.member?.working_languages || [] }}
      projects={projects.map(p => ({ project_id: p.project_id, project_name: p.project_name, format: p.format, segment: p.segment, shoot_date: p.shoot_date }))}
      initialProject={projectId}
      title={t('requests.form.title')}
    />
  );
  if (!project) return <main className={styles.page}>{form}</main>;
  return <ProjectWorkspace t={t} projectId={project.project_id} current="partners" project={project}>{form}</ProjectWorkspace>;
}
