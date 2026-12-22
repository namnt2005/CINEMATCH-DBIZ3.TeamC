import { headers } from 'next/headers';
import { getSession } from '../../../lib/auth/session.js';
import { getI18n } from '../../../lib/i18n/server.js';
import { searchAudit } from '../../../lib/db/audit-log.js';
import WorkspaceShell from '../../components/ui/workspace-shell.js';
import PageHeader from '../../components/ui/page-header.js';
import Notice from '../../components/ui/notice.js';
import Button from '../../components/ui/button.js';
import AdminMenu from '../admin-menu.js';
import AuditClient from './audit-client.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('audit.meta.title')} · CINEMATCH` };
}

/**
 * SC-41 Admin — Audit log (/admin/audit), M10 FR-008, FR-009, BR-005 (specs/010-m10-backoffice T052).
 * admin only (SR-413); any other role gets the not-authorised page. Read only: no edit or delete control (SR-411).
 */
export default async function AuditPage() {
  const session = await getSession({ headers: headers() });
  const { t } = await getI18n();
  if (session.role !== 'admin') {
    return (
      <WorkspaceShell nav={null} header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('audit.title')} />}>
        <Notice tone="warning" title={t('audit.admin_only')}
          action={<Button variant="outline" href="/login?next=%2Fadmin%2Faudit">{t('admin.staff_only.login')}</Button>} />
      </WorkspaceShell>
    );
  }
  const initial = await searchAudit(session, {}).catch(() => null);
  return (
    <WorkspaceShell
      nav={<AdminMenu role={session.role} current="/admin/audit" />}
      header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('audit.title')} lead={t('audit.lead')} />}
    >
      <AuditClient initial={JSON.parse(JSON.stringify(initial))} />
    </WorkspaceShell>
  );
}
