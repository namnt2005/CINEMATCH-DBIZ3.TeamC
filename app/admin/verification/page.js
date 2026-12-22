import { headers } from 'next/headers';
import { getSession } from '../../../lib/auth/session.js';
import { getI18n } from '../../../lib/i18n/server.js';
import { listVerificationQueue } from '../../../lib/db/verification.js';
import { getAllProvinces } from '../../../lib/db/locations.js';
import WorkspaceShell from '../../components/ui/workspace-shell.js';
import PageHeader from '../../components/ui/page-header.js';
import Notice from '../../components/ui/notice.js';
import Button from '../../components/ui/button.js';
import AdminMenu from '../admin-menu.js';
import VerificationQueue from './verification-queue.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('queue.meta.title')} · CINEMATCH` };
}

/**
 * SC-36 Admin — Verification queue (/admin/verification), M4 FR-009, FR-010, Q3: vfda_staff and admin only (SR-351).
 * Workspace shell with the shared admin menu (X-06).
 */
export default async function VerificationQueuePage() {
  const session = await getSession({ headers: headers() });
  const { t } = await getI18n();
  if (!['vfda_staff', 'admin'].includes(session.role)) {
    return (
      <WorkspaceShell nav={null} header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('admin.staff_only.title')} />}>
        <Notice tone="warning" title={t('admin.staff_only.text')}
          action={<Button variant="outline" href="/login?next=%2Fadmin%2Fverification">{t('admin.staff_only.login')}</Button>} />
      </WorkspaceShell>
    );
  }
  const queue = await listVerificationQueue(session, { status: 'pending' }).catch(() => ({ counts: { pending: 0, approved: 0, rejected: 0 }, oldest_pending_days: null, requests: [] }));
  const provinces = Object.fromEntries((await getAllProvinces().catch(() => [])).map(p => [Number(p.province_id), p.name]));
  return (
    <WorkspaceShell nav={<AdminMenu role={session.role} current="/admin/verification" counts={{ verification: queue.counts.pending }} />}
      header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('queue.title')} />}>
      <VerificationQueue initial={JSON.parse(JSON.stringify(queue))} provinces={provinces} />
    </WorkspaceShell>
  );
}
