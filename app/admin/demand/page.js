import { headers } from 'next/headers';
import { getSession } from '../../../lib/auth/session.js';
import { getI18n } from '../../../lib/i18n/server.js';
import { getDemand } from '../../../lib/db/demand.js';
import { currentPeriod, periodOf } from '../../../lib/demand/period.js';
import WorkspaceShell from '../../components/ui/workspace-shell.js';
import PageHeader from '../../components/ui/page-header.js';
import Notice from '../../components/ui/notice.js';
import Button from '../../components/ui/button.js';
import AdminMenu from '../admin-menu.js';
import DemandClient from './demand-client.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('demand.meta.title')} · CINEMATCH` };
}

/**
 * SC-39 Admin — Demand index (/admin/demand), M10 FR-003..FR-005, BR-003, Q1 (specs/010-m10-backoffice T068).
 * vfda_staff and admin only (SR-393); opens on the current quarter in Vietnam time, or on ?granularity=&start=. The page header with the period
 * is drawn by the client part, because the period changes there.
 */
export default async function DemandPage({ searchParams = {} }) {
  const session = await getSession({ headers: headers() });
  const { t } = await getI18n();
  if (!['vfda_staff', 'admin'].includes(session.role)) {
    return (
      <WorkspaceShell nav={null} header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('demand.title')} />}>
        <Notice tone="warning" title={t('demand.staff_only')}
          action={<Button variant="outline" href="/login?next=%2Fadmin%2Fdemand">{t('admin.staff_only.login')}</Button>} />
      </WorkspaceShell>
    );
  }
  // ?granularity=&start= opens another period (SC-40 *Open in demand index*); anything invalid opens the current quarter
  const asked = periodOf(searchParams.granularity, searchParams.start);
  const period = asked.ok ? asked.value : currentPeriod('quarter');
  const initial = await getDemand(session, { granularity: period.granularity, start: period.start }).catch(() => null);
  return (
    <WorkspaceShell nav={<AdminMenu role={session.role} current="/admin/demand" />}>
      <DemandClient initial={JSON.parse(JSON.stringify(initial))} initialPeriod={period} />
    </WorkspaceShell>
  );
}
