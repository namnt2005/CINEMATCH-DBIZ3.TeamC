import { headers } from 'next/headers';
import { getSession } from '../../lib/auth/session.js';
import { getI18n } from '../../lib/i18n/server.js';
import { getOverview } from '../../lib/db/overview.js';
import { getProfileName } from '../../lib/db/profiles.js';
import WorkspaceShell from '../components/ui/workspace-shell.js';
import PageHeader from '../components/ui/page-header.js';
import Notice from '../components/ui/notice.js';
import Button from '../components/ui/button.js';
import AdminMenu from './admin-menu.js';
import OverviewClient from './overview-client.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('adminhome.meta.title')} · CINEMATCH` };
}

/**
 * SC-34 Admin — Overview (/admin), M10 FR-001, FR-004, FR-008, FR-009 (specs/010-m10-backoffice T103).
 * vfda_staff, vfda_legal and admin (SR-371); each tile reads the owning module (SR-372); vfda_legal sees the
 * draft-rule tile only, without the demand and report panels (FR-004, OQ 11); the latest actions are for admin (OQ 4).
 */
export default async function OverviewPage() {
  const session = await getSession({ headers: headers() });
  const { t } = await getI18n();
  if (!['vfda_staff', 'vfda_legal', 'admin'].includes(session.role)) {
    return (
      <WorkspaceShell nav={null} header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('adminhome.title')} />}>
        <Notice tone="warning" title={t('adminhome.staff_only')}
          action={<Button variant="outline" href="/login?next=%2Fadmin">{t('admin.staff_only.login')}</Button>} />
      </WorkspaceShell>
    );
  }
  const [initial, name] = await Promise.all([
    getOverview(session).catch(() => null),
    session.userId ? getProfileName(session.userId).catch(() => null) : null
  ]);
  const plain = initial ? JSON.parse(JSON.stringify(initial)) : null;
  return (
    <WorkspaceShell nav={<AdminMenu role={session.role} current="/admin" overview={plain ?? undefined} />}>
      <OverviewClient initial={plain} role={session.role} name={name} now={new Date().toISOString()} />
    </WorkspaceShell>
  );
}
