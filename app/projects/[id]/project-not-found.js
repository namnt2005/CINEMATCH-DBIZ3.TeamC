// Project not found, or the viewer is not a member: the same block on every project screen (SC-12, SC-13, SC-26,
// SC-27, SC-29, SC-32, project content check). Server component; t is passed in.
import EmptyState from '../../components/ui/empty-state.js';
import Button from '../../components/ui/button.js';
import styles from '../projects.module.css';

export default function ProjectNotFound({ t }) {
  return (
    <main className={styles.page}>
      <div role="alert">
        <EmptyState title={t('dashboard.not_found')} action={<Button variant="outline" href="/projects">{t('dashboard.nav.back')}</Button>} />
      </div>
    </main>
  );
}
