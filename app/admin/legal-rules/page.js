import { headers } from 'next/headers';
import { getSession } from '../../../lib/auth/session.js';
import { getI18n } from '../../../lib/i18n/server.js';
import { listRules, listVersions } from '../../../lib/db/legal-rules.js';
import WorkspaceShell from '../../components/ui/workspace-shell.js';
import PageHeader from '../../components/ui/page-header.js';
import Notice from '../../components/ui/notice.js';
import Button from '../../components/ui/button.js';
import AdminMenu from '../admin-menu.js';
import RulesClient from './rules-client.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('rules.meta.title')} · CINEMATCH` };
}

/**
 * SC-37 Admin — Legal rule base (/admin/legal-rules), M2 FR-001..FR-004: vfda_legal writes and signs; admin reads (D9).
 * Workspace shell with the shared admin menu (X-06).
 */
export default async function LegalRulesPage() {
  const session = await getSession({ headers: headers() });
  const { t } = await getI18n();
  if (!['vfda_legal', 'admin'].includes(session.role)) {
    return (
      <WorkspaceShell nav={null} header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('rules.only.title')} />}>
        <Notice tone="warning" title={t('rules.only.text')}
          action={<Button variant="outline" href="/login?next=%2Fadmin%2Flegal-rules">{t('admin.staff_only.login')}</Button>} />
      </WorkspaceShell>
    );
  }
  const [list, history] = await Promise.all([listRules(session, {}).catch(() => ({ rule_version: null, counts: {}, rules: [] })), listVersions(session).catch(() => ({ versions: [] }))]);
  return (
    <WorkspaceShell nav={<AdminMenu role={session.role} current="/admin/legal-rules" />}
      header={<PageHeader eyebrow={t('moderation.eyebrow')} title={t('rules.title')} />}>
      <RulesClient initial={JSON.parse(JSON.stringify(list))} history={JSON.parse(JSON.stringify(history.versions))} canWrite={session.role === 'vfda_legal'} />
    </WorkspaceShell>
  );
}
