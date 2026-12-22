// SC-16 NotFound state: no published location has this address.
import { getI18n } from '../../../lib/i18n/server.js';
import EmptyState from '../../components/ui/empty-state.js';
import Button from '../../components/ui/button.js';
import styles from '../locations.module.css';

export default async function LocationNotFound() {
  const { t } = await getI18n();
  return (
    <main className={`${styles.page} ${styles.narrow}`}>
      <EmptyState icon="map" title={t('detail.not_found.title')} text={t('detail.not_found.text')}
        action={<Button variant="outline" href="/locations">{t('detail.back')}</Button>} />
    </main>
  );
}
