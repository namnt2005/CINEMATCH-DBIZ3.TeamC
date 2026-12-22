import { headers } from 'next/headers';
import { getSession } from '../../../../lib/auth/session.js';
import { getI18n } from '../../../../lib/i18n/server.js';
import { getInvitation } from '../../../../lib/db/partner-invitations.js';
import PageHeader from '../../../components/ui/page-header.js';
import Panel from '../../../components/ui/panel.js';
import Notice from '../../../components/ui/notice.js';
import Button from '../../../components/ui/button.js';
import AcceptButton from './accept-button.js';
import styles from '../../../partners/partners.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('invitations.accept.meta')} · CINEMATCH` };
}

/** Accept a partner invitation (/invitations/partner/:code), M4 BR-003: sign in with the invited address, then accept. */
export default async function AcceptInvitationPage({ params }) {
  const session = await getSession({ headers: headers() });
  const { t } = await getI18n();
  const invitation = await getInvitation(params.code).catch(() => null);
  const next = encodeURIComponent(`/invitations/partner/${params.code}`);
  const signedIn = session.isAuthenticated && session.userId;
  return (
    <main className={`${styles.page} ${styles.narrow}`}>
      <PageHeader title={t('invitations.accept.title')} />
      {!invitation ? <Notice tone="danger" title={t('invitations.accept.unknown')} /> : (
        <Panel padding="large">
          <div className={styles.stack}>
            <p className={styles.text}>{t('invitations.accept.text', { organisation: invitation.org_name })}</p>
            <p className={styles.muted}>{t('invitations.accept.for', { email: invitation.email_hint })}</p>
            {invitation.state !== 'open' ? <Notice tone="danger" title={t(`invitations.accept.${invitation.state}`)} />
              : signedIn ? <AcceptButton code={params.code} />
                : (
                  <div className={styles.actions}>
                    <Button href={`/login?next=${next}`}>{t('invitations.accept.login')}</Button>
                    <Button variant="outline" href={`/signup?next=${next}`}>{t('invitations.accept.register')}</Button>
                  </div>
                )}
          </div>
        </Panel>
      )}
    </main>
  );
}
