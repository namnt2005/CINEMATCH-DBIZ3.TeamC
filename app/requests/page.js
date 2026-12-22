import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSession } from '../../lib/auth/session.js';
import { getI18n } from '../../lib/i18n/server.js';
import { listRequests } from '../../lib/db/collab.js';
import { projectParam, withProject, loginHref } from '../partners/project-param.js';
import { projectContext } from '../partners/project-context.js';
import { ProjectWorkspace } from '../projects/[id]/project-nav.js';
import { statusTone } from './status-tone.js';
import PageHeader from '../components/ui/page-header.js';
import DataTable from '../components/ui/data-table.js';
import Badge from '../components/ui/badge.js';
import Button from '../components/ui/button.js';
import EmptyState from '../components/ui/empty-state.js';
import styles from './requests.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('requests.meta.title')} · CINEMATCH` };
}

const vnDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');

/**
 * SC-25 request list (SC-24 in the screen list, laid out as the SC-36 table, X-07): one project (?project=, with the
 * project workspace), a member's outgoing list, a partner's inbox (FR-013). project= survives the sign-in.
 */
export default async function RequestsPage({ searchParams }) {
  const projectId = projectParam(searchParams);
  const session = await getSession({ headers: headers() });
  if (!session.isAuthenticated || !session.userId) redirect(loginHref(withProject('/requests', projectId)));
  const { t } = await getI18n();
  const partner = session.role === 'partner';
  const scope = projectId ? { project_id: projectId } : { direction: partner ? 'incoming' : 'outgoing' };
  const [{ requests }, project] = await Promise.all([
    listRequests(session, scope).catch(() => ({ requests: [] })), projectContext(session, projectId)
  ]);
  const heading = project ? t('requests.project_list', { project: project.project_name }) : t(partner ? 'requests.incoming' : 'requests.outgoing');
  const columns = [
    partner
      ? { key: 'project', label: t('requests.col.project'), render: (r) => <a className={styles.link} href={`/requests/${r.request_id}`}>{r.project.project_name}</a> }
      : { key: 'partner', label: t('requests.col.partner'), render: (r) => <a className={styles.link} href={withProject(`/requests/${r.request_id}`, projectId)}>{r.organisation.org_name}</a> },
    { key: 'status', label: t('requests.col.status'), render: (r) => <Badge tone={statusTone(r.status)} label={t(`requests.status.${r.status}`)} /> },
    { key: 'services', label: t('requests.col.services'), render: (r) => r.services.map(g => t(`partners.group.${g}`)).join(', ') },
    { key: 'sent', label: t('requests.col.sent'), render: (r) => vnDate(r.sent_at) },
    { key: 'open', label: t('requests.col.action'), align: 'end',
      render: (r) => <Button variant="outline" size="compact" href={withProject(`/requests/${r.request_id}`, projectId)}>{t('requests.open')}</Button> }
  ];
  const body = (
    <div className={styles.main}>
      <PageHeader title={heading} lead={t('requests.title')}
        actions={partner ? null : <Button variant="outline" size="small" href={withProject('/partners', projectId)}>{t('requests.find_partner')}</Button>} />
      <DataTable caption={heading} captionHidden columns={columns} rows={requests} rowKey="request_id"
        empty={<EmptyState icon="search" title={t('requests.none')}
          action={partner ? null : <Button href={withProject('/partners', projectId)}>{t('requests.find_partner')}</Button>} />} />
    </div>
  );
  if (!project) return <main className={styles.page}>{body}</main>;
  return <ProjectWorkspace t={t} projectId={project.project_id} current="partners" project={project}>{body}</ProjectWorkspace>;
}
