import { getI18n } from '../../../lib/i18n/server.js';
import { methodModel } from '../[slug]/province-view.js';
import PageHeader from '../../components/ui/page-header.js';
import Panel from '../../components/ui/panel.js';
import Breadcrumb from '../../components/ui/breadcrumb.js';
import styles from '../[slug]/province.module.css';

// The language comes from the request (cookie), and the shared view module reaches lib/db/admin-shape.js
export const dynamic = 'force-dynamic';

/**
 * How the provincial readiness index is calculated (/provinces/method, specs/011-m3-compare R8; SR-193, FR-019). Public
 * and static: the four components, their measure and sample size, the 25 % weights, the re-weighting over k, the
 * condition (5 verified locations, a contact verified within 12 months) and the *small sample* rule. It shows no
 * province's numbers. A static folder, so Next.js resolves it before app/provinces/[slug] (R3).
 */
export default async function ProvinceMethodPage() {
  const { t } = await getI18n();
  const m = methodModel(t);
  return (
    <main className={styles.page}>
      <Breadcrumb label={t('ui.breadcrumb')} items={[{ label: t('search.title'), href: '/locations' }, { label: t('province.method.title') }]} />
      <PageHeader title={t('province.method.title')} lead={t('province.method.lead')} />
      <Panel padding="large" className={styles.method}>
        <h2>{t('province.components')}</h2>
        <ul className={styles.componentList}>
          {m.components.map((c) => (
            <li key={c.key} className={styles.componentItem}>
              <span className={styles.componentName}>{c.label} · {t('province.method.weight')} {c.weight}</span>
              <span>{c.measure}</span>
              <span className={styles.muted}>{c.sample}</span>
            </li>
          ))}
        </ul>
        <p>{m.formula}</p>
        <p>{m.missing}</p>
        <p>{m.condition}</p>
        <p>{m.small}</p>
      </Panel>
    </main>
  );
}
