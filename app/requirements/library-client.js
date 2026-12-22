'use client';
// SC-30 in the order of docs/screens/screen-spec-SC-30.md: title (#2), rule set line (#3), topic filter with counts (#4),
// segment filter (#5), rule cards (#6–#12) with the Sample label (D15), pre-check call to action (#13), disclaimer (#14).
// Filters are toggle buttons (aria-pressed); the choice is kept in the page URL (interactions 1–2).
// Look: Light v4 tokens and app/components/ui/.
import { useRouter } from 'next/navigation';
import { useT, useLocale } from '../../lib/i18n/client.js';
import { visibleCards, filterHref, topicKey } from '../../lib/requirements/view.js';
import { TOPICS, SEGMENTS } from '../../lib/legal/input.js';
import PageHeader from '../components/ui/page-header.js';
import Chip from '../components/ui/chip.js';
import Badge from '../components/ui/badge.js';
import Button from '../components/ui/button.js';
import EmptyState from '../components/ui/empty-state.js';
import ErrorState from '../components/ui/error-state.js';
import styles from './requirements.module.css';

export default function LibraryClient({ data, filters }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const go = (next) => router.push(filterHref({ ...filters, ...next }));
  if (!data) {
    return (
      <main className={styles.page}>
        <PageHeader title={t('requirements.title')} />
        <ErrorState title={t('requirements.error.load')} onRetry={() => router.refresh()} retryLabel={t('requirements.retry')} />
      </main>
    );
  }
  const cards = visibleCards(data.rules, locale);
  return (
    <main className={styles.page}>
      <PageHeader title={t('requirements.title')} lead={t('requirements.rule_set', { version: data.rule_version ?? '—', count: data.total })} />
      <div className={styles.filters}>
        <div role="group" aria-label={t('requirements.filter.topic')} className={styles.group}>
          <Chip label={t('requirements.filter.all_topics')} selected={!filters.topic} onClick={() => go({ topic: null })} />
          {TOPICS.map(x => (
            <Chip key={x} label={`${t(topicKey(x))} (${data.counts[x] ?? 0})`} selected={filters.topic === x}
              onClick={() => go({ topic: x })} className={data.counts[x] ? undefined : styles.emptyChip} />
          ))}
        </div>
        <div role="group" aria-label={t('requirements.filter.segment')} className={styles.group}>
          <span className={styles.groupLabel}>{t('requirements.filter.segment')}:</span>
          <Chip label={t('requirements.filter.all')} selected={!filters.segment} onClick={() => go({ segment: null })} />
          {SEGMENTS.map(x => <Chip key={x} label={`${x} · ${t(`router.segment.${x}`)}`} selected={filters.segment === x} onClick={() => go({ segment: x })} />)}
        </div>
      </div>
      {cards.length === 0 ? (
        <EmptyState icon="search" title={t('requirements.empty')}
          action={<Button variant="outline" size="small" href={filterHref({ segment: filters.segment })}>{t('requirements.empty.back')}</Button>} />
      ) : (
        <ul className={styles.cards}>
          {cards.map(c => (
            <li key={c.code} className={styles.card}>
              <div className={styles.meta}>
                <Badge tone={c.severityKey.endsWith('action') ? 'danger' : 'warning'} label={t(c.severityKey)} />
                {c.sampleKey ? <Badge tone="neutral" label={t(c.sampleKey)} /> : null}
              </div>
              <h2 className={styles.cardTitle}><a href={c.href}>{c.title}</a></h2>
              <p className={styles.meta}>{c.code} · {t(c.topicKey)}</p>
              <p className={styles.line}>{c.citation}</p>
              <p className={styles.small}>{t('requirements.version', { version: c.version })}</p>
              <a href={c.href} className={styles.link}>{t('requirements.read')}</a>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.actions}><Button href="/pre-check" icon="arrow">{t('requirements.cta')}</Button></div>
      <p className={styles.disclaimer}>{t('requirements.disclaimer')}</p>
    </main>
  );
}
