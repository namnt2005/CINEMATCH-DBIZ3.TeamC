import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSession } from '../../../../lib/auth/session.js';
import { getI18n } from '../../../../lib/i18n/server.js';
import { getMyOrganisation } from '../../../../lib/db/partners.js';
import { listMyVerification } from '../../../../lib/db/verification.js';
import PageHeader from '../../../components/ui/page-header.js';
import Notice from '../../../components/ui/notice.js';
import Button from '../../../components/ui/button.js';
import VerifyForm from './verify-form.js';
import styles from '../../partners.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('verification.meta.title')} · CINEMATCH` };
}

/** SC-22 Submit verification (/partners/me/verify), M4 FR-008, BR-004: the PDF goes straight to the private bucket (R10). */
export default async function VerifyPage() {
  const session = await getSession({ headers: headers() });
  if (!session.isAuthenticated || !session.userId) redirect('/login?next=%2Fpartners%2Fme%2Fverify');
  const { t } = await getI18n();
  const mine = session.role === 'partner' ? await getMyOrganisation(session).catch(() => null) : null;
  if (!mine) {
    return (
      <main className={`${styles.page} ${styles.narrow}`}>
        <PageHeader title={t('verification.title')} />
        <Notice tone="warning" role="alert" title={t('org.not_partner')} action={<Button variant="outline" href="/partners">{t('partners.profile.breadcrumb')}</Button>} />
      </main>
    );
  }
  const history = await listMyVerification(session).catch(() => ({ current: null, history: [] }));
  return <main className={styles.page}><VerifyForm org={JSON.parse(JSON.stringify(mine.organisation))} initial={JSON.parse(JSON.stringify(history))} /></main>;
}
