import { headers } from 'next/headers';
import { getSession } from '../../../lib/auth/session.js';
import { getI18n } from '../../../lib/i18n/server.js';
import { listQueue, getItem } from '../../../lib/db/moderation.js';
import { getAllProvinces } from '../../../lib/db/locations.js';
import WorkspaceShell from '../../components/ui/workspace-shell.js';
import PageHeader from '../../components/ui/page-header.js';
import Notice from '../../components/ui/notice.js';
import Button from '../../components/ui/button.js';
import AdminMenu from '../admin-menu.js';
import ModerationClient from './moderation-client.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('moderation.meta.title')} · CINEMATCH` };
}

/**
 * SC-38 Admin — Content moderation (/admin/moderation), M10 FR-001, FR-002, BR-001, BR-002 (specs/010-m10-backoffice).
 * vfda_staff and admin only; any other role gets the not-authorised page (SR-371).
 */
export default async function ModerationPage() {
  const session = await getSession({ headers: headers() });
  const { t } = await getI18n();
  if (!['vfda_staff', 'admin'].includes(session.role)) {
    return (
      <WorkspaceShell nav={null} header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('moderation.staff_only.title')} />}>
        <Notice tone="warning" title={t('admin.staff_only.text')}
          action={<Button variant="outline" href="/login?next=%2Fadmin%2Fmoderation">{t('admin.staff_only.login')}</Button>} />
      </WorkspaceShell>
    );
  }
  let queue = null;
  let item = null;
  try {
    queue = await listQueue(session, {});
    if (queue.items[0]) item = await getItem(session, queue.items[0].content_id).catch(() => null);
  } catch {
    queue = null;
  }
  const provinces = Object.fromEntries((await getAllProvinces().catch(() => [])).map(p => [Number(p.province_id), p.name]));
  return (
    <WorkspaceShell
      nav={<AdminMenu role={session.role} current="/admin/moderation" counts={queue ? { moderation: queue.pending } : undefined} />}
      header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('moderation.title')} lead={t('moderation.lead')} />}
    >
      <ModerationClient initialQueue={JSON.parse(JSON.stringify(queue))} initialItem={JSON.parse(JSON.stringify(item))} provinces={provinces} />
    </WorkspaceShell>
  );
}
