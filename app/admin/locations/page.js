import { headers } from 'next/headers';
import { getSession } from '../../../lib/auth/session.js';
import { getI18n } from '../../../lib/i18n/server.js';
import { getAllProvinces } from '../../../lib/db/locations.js';
import { getProfileName } from '../../../lib/db/profiles.js';
import WorkspaceShell from '../../components/ui/workspace-shell.js';
import PageHeader from '../../components/ui/page-header.js';
import Notice from '../../components/ui/notice.js';
import Button from '../../components/ui/button.js';
import AdminMenu from '../admin-menu.js';
import AdminLocationsClient from './admin-locations-client.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('admin.title')} · CINEMATCH` };
}

/**
 * SC-35 Admin — Locations (/admin/locations), M3 US-3.
 * vfda_staff only (SC-35 #7; admin inherits, D5). The role comes from the Supabase session (@supabase/ssr);
 * without Supabase, from MOCK_AUTH_DEFAULT_ROLE on the dev server (x-mock-role counts only in `npm test`).
 * Workspace shell with the shared admin menu (X-06) in place of the old in-page bar (#1–#2).
 */
export default async function AdminLocationsPage() {
  const session = await getSession({ headers: headers() });
  const { t } = await getI18n();

  if (!['vfda_staff', 'admin'].includes(session.role)) {
    // The middleware already sends guests to /login and others get 403; this is the last line of defence
    return (
      <WorkspaceShell nav={null} header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('admin.staff_only.title')} />}>
        <Notice tone="warning" title={t('admin.staff_only.text')}
          action={<Button variant="outline" href="/login?next=%2Fadmin%2Flocations">{t('admin.staff_only.login')}</Button>} />
      </WorkspaceShell>
    );
  }

  const provinces = (await getAllProvinces()).map(p => ({ province_id: Number(p.province_id), name: p.name }));
  const staffName = await getProfileName(session.userId);

  return (
    <WorkspaceShell nav={<AdminMenu role={session.role} current="/admin/locations" />}
      header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('admin.title')} />}>
      <AdminLocationsClient provinces={provinces} staffName={staffName || 'VFDA staff'} />
    </WorkspaceShell>
  );
}
