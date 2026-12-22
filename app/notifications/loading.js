// SC-09 Loading state: six grey rows while the server reads the notifications (Screen Spec SC-09 §6).
import { getI18n } from '../../lib/i18n/server.js';
import AuthFrame from '../components/auth/frame.js';
import LoadingState from '../components/ui/loading-state.js';
import styles from './notifications.module.css';

export default async function NotificationsLoading() {
  const { t } = await getI18n();
  return (
    <AuthFrame>
      <div className={styles.page}><LoadingState label={t('notification.loading')} lines={6} /></div>
    </AuthFrame>
  );
}
