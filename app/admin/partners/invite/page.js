import { headers } from 'next/headers';
import { getSession } from '../../../../lib/auth/session.js';
import { getI18n } from '../../../../lib/i18n/server.js';
import { listInvitations, listInvitableOrganisations } from '../../../../lib/db/partner-invitations.js';
import { getAllProvinces } from '../../../../lib/db/locations.js';
import WorkspaceShell from '../../../components/ui/workspace-shell.js';
import PageHeader from '../../../components/ui/page-header.js';
import Notice from '../../../components/ui/notice.js';
import Button from '../../../components/ui/button.js';
import AdminMenu from '../../admin-menu.js';
import InviteForm from './invite-form.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('invitations.meta.title')} · CINEMATCH` };
}

/**
 * Invite a partner (/admin/partners/invite), M4 BR-003: vfda_staff and admin only; no Screen Spec (research Open
 * question 9). Workspace shell with the shared admin menu (X-06), the SC-36 list pattern (X-07).
 */
export default async function InvitePartnerPage() {
  const session = await getSession({ headers: headers() });
  const { t } = await getI18n();
  if (!['vfda_staff', 'admin'].includes(session.role)) {
    return (
      <WorkspaceShell nav={null} header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('admin.staff_only.title')} />}>
        <Notice tone="warning" title={t('admin.staff_only.text')}
          action={<Button variant="outline" href="/login?next=%2Fadmin%2Fpartners%2Finvite">{t('admin.staff_only.login')}</Button>} />
      </WorkspaceShell>
    );
  }
  const [organisations, list, provinces] = await Promise.all([
    listInvitableOrganisations(session).catch(() => []),
    listInvitations(session).catch(() => ({ invitations: [] })),
    getAllProvinces().catch(() => [])
  ]);
  return (
    <WorkspaceShell nav={<AdminMenu role={session.role} current="/admin/partners/invite" />}
      header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('invitations.title')} lead={t('invitations.intro')} />}>
      <InviteForm organisations={JSON.parse(JSON.stringify(organisations))} initial={JSON.parse(JSON.stringify(list.invitations))}
        provinces={provinces.map(p => ({ province_id: Number(p.province_id), name: p.name }))} />
    </WorkspaceShell>
  );
}
