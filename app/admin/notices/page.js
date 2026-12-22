import { headers } from 'next/headers';
import { getSession } from '../../../lib/auth/session.js';
import { getI18n } from '../../../lib/i18n/server.js';
import { listStaffNotices } from '../../../lib/db/notices.js';
import WorkspaceShell from '../../components/ui/workspace-shell.js';
import PageHeader from '../../components/ui/page-header.js';
import Notice from '../../components/ui/notice.js';
import Button from '../../components/ui/button.js';
import AdminMenu from '../admin-menu.js';
import NoticesQueue from './notices-queue.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('notices.staff.title')} · CINEMATCH` };
}

/**
 * SC-32 Provincial notices, VFDA side (/admin/notices), M7 BR-001 and D3: the review queue (Approve / Request
 * changes) and the province's reply. vfda_staff only (admin inherits); the middleware guards /admin first.
 * Workspace shell with the shared admin menu (X-06); the system sends nothing to a province (BR-001).
 */
export default async function AdminNoticesPage() {
  const session = await getSession({ headers: headers() });
  const { t } = await getI18n();
  if (!['vfda_staff', 'admin'].includes(session.role)) {
    return (
      <WorkspaceShell nav={null} header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('admin.staff_only.title')} />}>
        <Notice tone="warning" title={t('admin.staff_only.text')}
          action={<Button variant="outline" href="/login?next=%2Fadmin%2Fnotices">{t('admin.staff_only.login')}</Button>} />
      </WorkspaceShell>
    );
  }
  const { notices } = await listStaffNotices(session, { status: 'submitted' }).catch(() => ({ notices: [] }));
  return (
    <WorkspaceShell nav={<AdminMenu role={session.role} current="/admin/notices" />}
      header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('notices.staff.title')} lead={t('notices.staff.purpose')} />}>
      <NoticesQueue initialNotices={JSON.parse(JSON.stringify(notices))} />
    </WorkspaceShell>
  );
}
