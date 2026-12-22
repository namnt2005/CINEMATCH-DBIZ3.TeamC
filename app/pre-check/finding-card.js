'use client';
// One finding card of SC-48 (#7–#10): severity label, title, citation and rule code, what the rule says and its
// *Points to consider* — all the signed rule's own words (SR-073); the Sample label for sample rules (D15).
// Look: Light v4 tokens; severity shown by a badge in words and by the border colour.
import { useLocale, useT } from '../../lib/i18n/client.js';
import { severityKey } from '../../lib/content-check/view.js';
import Badge from '../components/ui/badge.js';
import { cx } from '../components/ui/cx.js';
import styles from './finding-card.module.css';

export default function FindingCard({ finding, children }) {
  const t = useT();
  const locale = useLocale();
  const vi = locale === 'vi';
  const action = finding.severity === 'action';
  return (
    <li id={`finding-${finding.n}`} className={cx(styles.card, action && styles.action)}>
      <div className={styles.meta}>
        <Badge tone={action ? 'danger' : 'warning'} label={`${finding.n}. ${t(severityKey(finding.severity))}`} />
        {finding.is_sample ? <Badge tone="neutral" label={t('precheck.sample')} /> : null}
      </div>
      <h3 className={styles.title}>{vi ? finding.title_vi : finding.title_en}</h3>
      <p className={styles.line}>
        {t('precheck.card.citation')}: <span className={styles.citation}>{finding.citation}</span> · {t('precheck.card.code')}:{' '}
        <a href={`/requirements/${String(finding.rule_code).toLowerCase()}`} className={styles.link}>{finding.rule_code}</a>
      </p>
      {finding.quoted_text ? <p className={styles.line}>{t('precheck.card.passage')}: <q>{finding.quoted_text}</q></p> : null}
      <p className={styles.line}><span className={styles.label}>{t('precheck.card.description')}:</span> {vi ? finding.description_vi : finding.description_en}</p>
      <p className={styles.line}><span className={styles.label}>{t('precheck.card.guidance')}:</span> {vi ? finding.guidance_vi : finding.guidance_en}</p>
      {children}
    </li>
  );
}
