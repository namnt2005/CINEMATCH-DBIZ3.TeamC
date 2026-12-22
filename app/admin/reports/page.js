import { headers } from 'next/headers';
import { getSession } from '../../../lib/auth/session.js';
import { getI18n } from '../../../lib/i18n/server.js';
import { findReport } from '../../../lib/db/reports.js';
import { periodOf, currentPeriod } from '../../../lib/demand/period.js';
import WorkspaceShell from '../../components/ui/workspace-shell.js';
import PageHeader from '../../components/ui/page-header.js';
import Notice from '../../components/ui/notice.js';
import Button from '../../components/ui/button.js';
import AdminMenu from '../admin-menu.js';
import ReportsClient from './reports-client.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('reports.meta.title')} · CINEMATCH` };
}

/** The quarter before the current one (the last finished quarter), as its first day. */
function lastFinishedQuarter() {
  const { start } = currentPeriod('quarter');
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 3);
  return d.toISOString().slice(0, 10);
}

/**
 * SC-40 Admin — Quarterly report (/admin/reports?start=YYYY-MM-01), M10 FR-006, FR-007, BR-004, BR-005
 * (specs/010-m10-backoffice T090). vfda_staff and admin only (SR-372). Without ?start= it opens the last finished quarter.
 */
export default async function ReportsPage({ searchParams = {} }) {
  const session = await getSession({ headers: headers() });
  const { t } = await getI18n();
  if (!['vfda_staff', 'admin'].includes(session.role)) {
    return (
      <WorkspaceShell nav={null} header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('reports.title_plain')} />}>
        <Notice tone="warning" title={t('reports.staff_only')}
          action={<Button variant="outline" href="/login?next=%2Fadmin%2Freports">{t('admin.staff_only.login')}</Button>} />
      </WorkspaceShell>
    );
  }
  const asked = periodOf('quarter', searchParams.start);
  const period = asked.ok ? asked.value : periodOf('quarter', lastFinishedQuarter()).value;
  const initial = await findReport(session, { start: period.start }).catch(() => null);
  return (
    <WorkspaceShell nav={<AdminMenu role={session.role} current="/admin/reports" />}>
      <ReportsClient initial={JSON.parse(JSON.stringify(initial))} period={period} />
    </WorkspaceShell>
  );
}
