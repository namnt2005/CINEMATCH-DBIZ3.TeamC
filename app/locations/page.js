import { headers } from 'next/headers';
import { getSession } from '../../lib/auth/session.js';
import { getI18n } from '../../lib/i18n/server.js';
import { projectParam } from '../partners/project-param.js';
import { projectContext } from '../partners/project-context.js';
import { ProjectWorkspace } from '../projects/[id]/project-nav.js';
import LocationsClient from './locations-client.js';

export const dynamic = 'force-dynamic';

/**
 * SC-14 Location suggestions (/locations). The search itself runs in the browser (locations-client.js). Opened from a
 * project (?project=, X-05, as /consult) the page shows the project workspace with *Locations* marked; without it,
 * or when the project cannot be read, the page is unchanged.
 */
export default async function LocationsPage({ searchParams }) {
  const projectId = projectParam(searchParams);
  if (!projectId) return <LocationsClient />;
  const session = await getSession({ headers: headers() });
  const project = await projectContext(session, projectId);
  if (!project) return <LocationsClient projectId={projectId} />;
  const { t } = await getI18n();
  return (
    <ProjectWorkspace t={t} projectId={project.project_id} current="locations" project={project}>
      <LocationsClient projectId={projectId} inWorkspace />
    </ProjectWorkspace>
  );
}
