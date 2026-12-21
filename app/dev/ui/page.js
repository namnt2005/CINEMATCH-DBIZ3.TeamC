// /dev/ui — the UI kit of app/components/ui/ in every variant and state (docs/design/integration-plan.md §5.2).
// For developers and reviewers only: in production it answers 404. Sample data are static props (no data read).
import { notFound } from 'next/navigation';
import { getI18n } from '../../../lib/i18n/server.js';
import Gallery from './gallery.js';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  if (process.env.NODE_ENV === 'production') return {};
  const { t } = await getI18n();
  return { title: t('devui.meta.title'), robots: { index: false, follow: false } };
}

export default function DevUiPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <Gallery />;
}
