import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getSession } from '../../../../lib/auth/session.js';
import { getProject } from '../../../../lib/db/projects.js';
import { getKit } from '../../../../lib/db/documents.js';
import { getI18n } from '../../../../lib/i18n/server.js';
import DocumentsClient from './documents-client.js';
import ProjectNotFound from '../project-not-found.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('documents.meta.title')} · CINEMATCH` };
}

/** SC-26 Document kit by segment (/projects/[id]/documents), M5 FR-001..FR-003: project members; owner and edit upload. */
export default async function DocumentsPage({ params, searchParams }) {
  const session = await getSession({ headers: headers() });
  if (!session.isAuthenticated || !session.userId) redirect(`/login?next=${encodeURIComponent(`/projects/${params.id}/documents`)}`);
  const { t } = await getI18n();
  const project = await getProject(session, params.id).catch(() => null);
  if (!project) return <ProjectNotFound t={t} />;
  const segment = typeof searchParams?.segment === 'string' ? searchParams.segment : null;
  const kit = await getKit(session, params.id, { segment }).catch(() => (segment ? getKit(session, params.id).catch(() => null) : null));
  const shown = { project_id: params.id, project_name: project.project_name, segment: project.segment, permission: project.permission };
  return <DocumentsClient project={shown} kit={kit ? JSON.parse(JSON.stringify(kit)) : null} />;
}
