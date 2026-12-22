import { getI18n } from '../lib/i18n/server.js';
import { LANDING } from './landing-content.js';
import Button from './components/ui/button.js';
import Panel from './components/ui/panel.js';
import Notice from './components/ui/notice.js';
import UncertaintyItem from './components/ui/uncertainty-item.js';
import JourneyStep from './components/ui/journey-step.js';
import styles from './landing.module.css';

// Clarifications Q3: the site-wide description names the association; the landing page has its own
export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t('meta.title'), description: t('landing.meta.description') };
}

const two = (n) => String(n).padStart(2, '0');

/**
 * SC-01 Landing (M1 FR-001), in the order of docs/screens/screen-spec-SC-01.md: headline and lead (#4–#5)
 * → the two buttons (#6–#7) → the four-uncertainties block (#8) → the 5-step journey (#10).
 * Not shown (plan D2, Clarifications Q3, SR-013): the legal-basis strip (#9) and the partnership line (#11).
 * Light v4 look (integration-plan X-02: CINEMATCH logo and landscape allowed; the association is not named, Clarifications Q3). Each item is
 * a link or "coming soon" as landing-content.js says: the page follows the data and decides nothing itself.
 */
export default async function LandingPage({ searchParams }) {
  const { t } = await getI18n();
  const L = LANDING;
  return (
    <main className={styles.page}>
      <div className={styles.frame}>
        {searchParams?.account_deleted ? <Notice tone="success">{t('account.deleted')}</Notice> : null}

        <div className={styles.hero}>
          <section className={styles.intro}>
            <p className={styles.eyebrow}>{t(L.eyebrow)}</p>
            <h1 className={styles.headline}>{t(L.headline)}</h1>
            <p className={styles.lead}>{t(L.lead)}</p>
            <div className={styles.actions}>
              <Button href={L.start.href} icon="arrow">{t(L.start.key)}</Button>
              {L.quickCheck.href ? (
                <Button variant="outline" href={L.quickCheck.href}>{t(L.quickCheck.key)}</Button>
              ) : (
                <Button variant="outline" href="/" disabled>
                  {t(L.quickCheck.key)}<span className={styles.soonTag}>· {t(L.soon)}</span>
                </Button>
              )}
            </div>
          </section>

          <Panel padding="large" elevated aria-labelledby="uncertain-title">
            <div className={styles.uncertain}>
              <h2 id="uncertain-title" className={styles.sectionTitle}>{t(L.uncertaintiesTitle)}</h2>
              <ul className={styles.list}>
                {L.uncertainties.map((item, i) => (
                  <UncertaintyItem
                    key={item.key} as="li" number={two(i + 1)} question={t(item.key)}
                    availability={item.href ? 'live' : 'soon'} href={item.href || undefined}
                    entryLabel={t(item.hint)} soonLabel={`${t(item.hint)} · ${t(L.soon)}`}
                  />
                ))}
              </ul>
            </div>
          </Panel>
        </div>

        <section aria-labelledby="journey-title" className={styles.journey}>
          <h2 id="journey-title" className={styles.sectionTitle}>{t(L.journeyTitle)}</h2>
          <ol className={styles.steps}>
            {L.journey.map((step, i) => (
              <JourneyStep key={step.title} as="li" number={two(i + 1)} title={t(step.title)} body={t(step.text)} />
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
