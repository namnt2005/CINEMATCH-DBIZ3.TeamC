'use client';
// SC-16 Error state: the location could not be read; Try again reloads it, the link goes back to SC-14.
import { useT } from '../../../lib/i18n/client.js';
import ErrorState from '../../components/ui/error-state.js';
import Button from '../../components/ui/button.js';
import styles from '../locations.module.css';

export default function LocationError({ reset }) {
  const t = useT();
  return (
    <main className={`${styles.page} ${styles.narrow}`}>
      <ErrorState title={t('detail.error')} onRetry={() => reset()} retryLabel={t('ui.retry')} />
      <div><Button variant="text" href="/locations">{t('detail.back')}</Button></div>
    </main>
  );
}
