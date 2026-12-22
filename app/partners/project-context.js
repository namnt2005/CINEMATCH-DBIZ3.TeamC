// The project of ?project= for the partner pages, as the project sidebar shows it (X-05). Read with the caller's
// session through the existing getProject (no lib/ change); null when there is none or it cannot be read.
import { getProject } from '../../lib/db/projects.js';

export async function projectContext(session, projectId) {
  if (!projectId || !session?.isAuthenticated || !session?.userId) return null;
  const project = await getProject(session, projectId).catch(() => null);
  return project ? { project_id: project.project_id, project_name: project.project_name, segment: project.segment, permission: project.permission } : null;
}
