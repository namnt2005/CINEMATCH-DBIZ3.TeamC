import { getI18n } from '../../../lib/i18n/server.js';
import { getSession } from '../../../lib/auth/session.js';
import { headers } from 'next/headers';
import { getRequirement } from '../../../lib/db/requirements.js';
import { severityKey, topicKey, filterHref } from '../../../lib/requirements/view.js';
import { vnDate } from '../../../lib/licensing/view.js';
import Breadcrumb from '../../components/ui/breadcrumb.js';
import PageHeader from '../../components/ui/page-header.js';
import Panel from '../../components/ui/panel.js';
import Badge from '../../components/ui/badge.js';
import Notice from '../../components/ui/notice.js';
import Button from '../../components/ui/button.js';
import styles from '../requirements.module.css';

export const dynamic = 'force-dynamic';

async function load(slug) {
  if (!/^[a-z0-9-]{1,120}$/.test(slug || '')) return { missing: true };
  try { return await getRequirement(slug); } catch (err) { return err?.code === 'NOT_FOUND' ? { missing: true } : { failed: true }; }
}

export async function generateMetadata({ params }) {
  const { t, locale } = await getI18n();
  const out = await load(params.slug);
  const title = out.rule ? (locale === 'vi' ? out.rule.title_vi : out.rule.title_en) : t('requirements.meta.title');
  return { title: `${title} · CINEMATCH` };
}

/** SC-31 Requirement detail (/requirements/[slug]), M2 FR-016: both languages and the citation; retired rules marked (SR-293).
 *  Look: Light v4 tokens and app/components/ui/. States: Default, Retired, not found / load failed. */
export default async function RequirementPage({ params }) {
  const { t, locale } = await getI18n();
  const out = await load(params.slug);
  if (!out.rule) {
    return (
      <main className={`${styles.page} ${styles.narrow}`}>
        <Notice tone={out.failed ? 'danger' : 'info'} role={out.failed ? 'alert' : 'status'}>{t(out.failed ? 'requirements.error.load' : 'requirements.detail.not_found')}</Notice>
        <Button variant="outline" href="/requirements">{t('requirements.detail.back')}</Button>
      </main>
    );
  }
  const r = out.rule;
  const session = await getSession({ headers: headers() }).catch(() => null);
  const consult = session?.isAuthenticated ? '/consult' : '/login?next=%2Fconsult';
  const langs = locale === 'vi' ? ['vi', 'en'] : ['en', 'vi'];
  const column = (lang) => (
    <Panel key={lang} as="section" lang={lang}>
      <h2 className={styles.sectionTitle}>{t('requirements.detail.description')} · {lang.toUpperCase()}</h2>
      <p className={styles.text}>{r[`description_${lang}`]}</p>
      <h3 className={styles.sectionTitle}>{t('requirements.detail.guidance')}</h3>
      <p className={styles.text}>{r[`guidance_${lang}`]}</p>
    </Panel>
  );
  return (
    <main className={styles.page}>
      <Breadcrumb label={t('requirements.detail.breadcrumb')} items={[
        { label: t('requirements.detail.breadcrumb'), href: '/requirements' },
        { label: t(topicKey(r.topic)), href: filterHref({ topic: r.topic }) },
        { label: r.rule_code }
      ]} />
      {r.retired ? <Notice tone="info">{t('requirements.detail.retired', { date: vnDate(r.retired_at), version: r.retired_version })}</Notice> : null}
      <PageHeader title={locale === 'vi' ? r.title_vi : r.title_en} lead={
        <div className={styles.meta}>
          <Badge tone={r.severity === 'action' ? 'danger' : 'warning'} label={t(severityKey(r.severity))} />
          {r.is_sample ? <Badge tone="neutral" label={t('rules.sample')} /> : null}
          <span>{r.rule_code} · {t(topicKey(r.topic))} · {t('requirements.detail.segments', { segments: r.segments.join(', ') })}</span>
        </div>
      } />
      <p className={styles.small}>{t('requirements.detail.version', { version: r.rule_version, date: vnDate(r.approved_at) })}</p>
      <div className={styles.columns}>{langs.map(column)}</div>
      <Panel as="section" aria-label={t('requirements.detail.citation')}>
        <h2 className={styles.sectionTitle}>{t('requirements.detail.citation')}</h2>
        <p className={styles.text}>{r.citation}</p>
      </Panel>
      <div className={styles.actions}>
        {r.retired ? null : <Button href="/pre-check" icon="arrow">{t('requirements.detail.check')}</Button>}
        <Button variant="outline" href={consult}>{t('requirements.detail.consult')}</Button>
      </div>
      {out.related.length ? (
        <section>
          <h2 className={styles.sectionTitle}>{t('requirements.detail.related')}</h2>
          <ul className={styles.related}>
            {out.related.map(x => <li key={x.rule_code}><a href={`/requirements/${x.rule_slug}`} className={styles.link}>{locale === 'vi' ? x.title_vi : x.title_en}</a> · {x.rule_code}</li>)}
          </ul>
        </section>
      ) : null}
      <p className={styles.disclaimer}>{t('requirements.disclaimer')}</p>
    </main>
  );
}
