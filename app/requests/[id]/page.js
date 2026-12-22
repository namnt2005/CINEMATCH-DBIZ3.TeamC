import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { getSession } from '../../../lib/auth/session.js';
import { getI18n } from '../../../lib/i18n/server.js';
import { getRequest } from '../../../lib/db/collab.js';
import { isUuidLike } from '../../../lib/api/partners.js';
import { loginHref } from '../../partners/project-param.js';
import { projectContext } from '../../partners/project-context.js';
import { ProjectWorkspace } from '../../projects/[id]/project-nav.js';
import { plain } from '../../projects/plain.js';
import RequestClient from './request-client.js';
import styles from '../requests.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('requests.meta.title')} · CINEMATCH` };
}

/**
 * SC-25 Collaboration request + status tracking (/requests/[id]), M4 FR-013..FR-017: the project's members and the
 * partner. The producer side sees the project workspace with *Partners* marked (X-05); the partner sees the page alone.
 */
export default async function RequestPage({ params }) {
  if (!isUuidLike(params.id)) notFound();
  const session = await getSession({ headers: headers() });
  if (!session.isAuthenticated || !session.userId) redirect(loginHref(`/requests/${params.id}`));
  const request = await getRequest(session, params.id).catch((e) => (e?.code === 'NOT_FOUND' ? null : Promise.reject(e)));
  if (!request) notFound();
  const viewer = session.role === 'partner' ? 'partner' : 'producer';
  const client = <RequestClient initial={plain(request)} viewer={viewer} />;
  const project = viewer === 'producer' ? await projectContext(session, request.project?.project_id) : null;
  if (!project) return <main className={styles.page}>{client}</main>;
  const { t } = await getI18n();
  return <ProjectWorkspace t={t} projectId={project.project_id} current="partners" project={project}>{client}</ProjectWorkspace>;
}
