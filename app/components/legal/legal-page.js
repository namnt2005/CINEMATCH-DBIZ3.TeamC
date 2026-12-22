// SC-42 Privacy policy and SC-43 Terms of use, in the order of their screen specs: title and draft banner (#2)
// → version and date (#3) → language switch (#4) → table of contents (#5) → sections (#6–#8) → the reader's
// consent record (SC-42 #9, SC-43 #8). The text of the version comes from lib/legal/documents.js (BR-003).
// Look: Light v4 tokens and app/components/ui/. States: Vietnamese version, Guest, Accepted earlier version, Version unavailable.
import { getI18n } from '../../../lib/i18n/server.js';
import { formatDate, formatTime } from '../../../lib/i18n/format.js';
import { getDocument } from '../../../lib/legal/documents.js';
import { getConsents } from '../../../lib/db/consent.js';
import { getSession } from '../../../lib/auth/session.js';
import LanguageChips from './language-chips.js';
import Panel from '../ui/panel.js';
import Notice from '../ui/notice.js';
import { cx } from '../ui/cx.js';
import styles from './legal.module.css';

const LINKS = { account: '/account', signup: '/signup', privacy: '/privacy', terms: '/terms' };

function Body({ text, t }) {
  return text.split(/(\[\[\w+\]\])/).map((part, i) => {
    const m = /^\[\[(\w+)\]\]$/.exec(part);
    return m ? <a key={i} href={LINKS[m[1]]} className={styles.link}>{t(`legal.link.${m[1]}`)}</a> : part;
  });
}

function ConsentRecord({ consents, current, kind, t }) {
  if (consents === null) {
    return <p>{t('legal.record.guest')} <a href="/signup" className={styles.link}>{t('legal.link.signup')}</a>.</p>;
  }
  const latest = consents[0];
  if (!latest) return <p>{t('legal.record.none')}</p>;
  const when = { version: latest.consent_version, date: formatDate(latest.accepted_at), time: formatTime(latest.accepted_at) };
  if (latest.consent_version !== current) {
    return (
      <p>
        {t('legal.record.earlier', when)}{' '}
        <a href={`/${kind}?version=${encodeURIComponent(latest.consent_version)}`} className={styles.link}>{t('legal.record.open_earlier')}</a>
      </p>
    );
  }
  return <p>{t('legal.record.accepted', when)}</p>;
}

export default async function LegalPage({ kind, version }) {
  const { t, locale } = await getI18n();
  const doc = getDocument(kind, version);
  const sections = doc.sections[locale] || doc.sections.en;
  const { headers } = await import('next/headers.js');
  const session = await getSession({ headers: headers() });
  const consents = session.isAuthenticated && session.userId ? await getConsents(session.userId).catch(() => []) : null;
  const recordSection = kind === 'privacy' ? 'consent' : 'acceptance';

  return (
    <main className={styles.page}>
      <div className={styles.top}>
        <div className={styles.heading}>
          <h1 className={styles.title}>{doc.title[locale] || doc.title.en}</h1>
          {doc.draft ? <Notice tone="warning" role="note" title={t('legal.draft.title')}>{t('legal.draft.text')}</Notice> : null}
        </div>
        <div className={styles.facts}>
          <LanguageChips />
          <div>{t('legal.version', { version: doc.version })}</div>
          <div>{t('legal.effective')}</div>
        </div>
      </div>

      {doc.requestedMissing ? <Notice tone="danger">{t('legal.missing_version')}</Notice> : null}

      <div className={styles.layout}>
        <Panel as="nav" tone="sand" aria-label={t('legal.toc')} className={styles.toc}>
          <p className={styles.tocTitle}>{t('legal.toc')}</p>
          <ol className={styles.tocList}>
            {sections.map(s => <li key={s.id}><a href={`#${s.id}`} className={styles.link}>{s.heading}</a></li>)}
          </ol>
        </Panel>
        <div className={styles.sections}>
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className={cx(styles.section, s.id === recordSection && styles.record)}>
              <h2 className={styles.sectionTitle}>{i + 1}. {s.heading}</h2>
              <p className={styles.body}><Body text={s.body} t={t} /></p>
              {s.id === recordSection ? (
                <div className={styles.recordBox}>
                  <ConsentRecord consents={consents} current={doc.version} kind={kind} t={t} />
                </div>
              ) : null}
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
