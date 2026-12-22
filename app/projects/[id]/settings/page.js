import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getSession } from '../../../../lib/auth/session.js';
import { getProject } from '../../../../lib/db/projects.js';
import { getI18n } from '../../../../lib/i18n/server.js';
import { todayInVietnam } from '../../../../lib/projects/input.js';
import SettingsClient from './settings-client.js';
import { plain } from '../../plain.js';
import ProjectNotFound from '../project-not-found.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('settings.title')} · CINEMATCH` };
}

/** SC-13 Project settings (/projects/[id]/settings): members only; edits through the M0 functions (FR-002, FR-004). */
export default async function SettingsPage({ params }) {
  const session = await getSession({ headers: headers() });
  if (!session.isAuthenticated || !session.userId) redirect(`/login?next=${encodeURIComponent(`/projects/${params.id}/settings`)}`);
  const { t } = await getI18n();
  const project = await getProject(session, params.id).catch(() => null);
  if (!project) {
    return <ProjectNotFound t={t} />;
  }
  return <SettingsClient project={plain(project)} userId={session.userId} today={todayInVietnam()} />;
}
