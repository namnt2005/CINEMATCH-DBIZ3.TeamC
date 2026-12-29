import { headers } from 'next/headers';
import { notFound, permanentRedirect } from 'next/navigation';
import { getProvincePage } from '../../../lib/db/provinces.js';
import { getSession } from '../../../lib/auth/session.js';
import { getI18n } from '../../../lib/i18n/server.js';
import { readinessModel, guestModel, mergerLine, indexText } from './province-view.js';
import Breadcrumb from '../../components/ui/breadcrumb.js';
import PageHeader from '../../components/ui/page-header.js';
import Panel from '../../components/ui/panel.js';
import Button from '../../components/ui/button.js';
import Notice from '../../components/ui/notice.js';
import ContactGate from '../../components/ui/contact-gate.js';
import DataTable from '../../components/ui/data-table.js';
import Badge from '../../components/ui/badge.js';
import styles from './province.module.css';

export const dynamic = 'force-dynamic';

const dateTime = (value, locale) => {
  const d = value ? new Date(String(value).replace(' ', 'T') + (/[zZ+]|-\d\d:?\d\d$/.test(String(value)) ? '' : 'Z')) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(d);
};

/**
 * SC-18 Provincial readiness index (/provinces/[slug], specs/011-m3-compare; FR-019, FR-020, BR-006, BR-007, Q4,
 * SR-191 … SR-195). Order of docs/screens/screen-spec-SC-18.md: name and merger note (#2), index (#3), trend (#4,
 * hidden: not enough history, decision 4), components with raw value, score and n (#5, #6), method link (#7),
 * featured locations (#8), suppliers (#9), other provinces of the region (#10), *View n locations* (#11), last
 * updated (#12). A guest gets only the public facts, read here on the server, and a sign-in prompt: the page source
 * holds no index value (Q4). An old name redirects (308) to the merged province with the merger line (SR-194).
 */
export default async function ProvincePage({ params, searchParams = {} }) {
  const slug = String(params.slug || '');
  const facts = await getProvincePage(slug, { signedIn: false });
  if (facts?.redirect) permanentRedirect(`/provinces/${facts.redirect.slug}?from=${encodeURIComponent(facts.redirect.from)}`);
  if (!facts) notFound();

  const session = await getSession({ headers: headers() });
  const signedIn = Boolean(session.isAuthenticated);
  const { t, locale } = await getI18n();
  const guest = guestModel(t, facts);
  const merger = mergerLine(t, typeof searchParams.from === 'string' ? searchParams.from : null, facts.province.name);
  const loginHref = `/login?next=${encodeURIComponent(`/provinces/${facts.province.slug}`)}`;
  const page = signedIn ? await getProvincePage(slug, { signedIn: true }) : null;

  const viewLocations = facts.location_count > 0
    ? <Button href={guest.locations_href} fullWidth>{guest.locations}</Button>
    : null;
  const methodLink = <a href="/provinces/method" className={styles.link}>{t('province.method.link')} →</a>;

  let body;
  if (!page) {
    body = (
      <div className={styles.guest}>
        <ContactGate access="guest" title={t('province.index')} text={t('province.sign_in')}
          action={<Button variant="outline" size="small" href={loginHref}>{t('province.sign_in.button')}</Button>} />
        <p className={styles.small}>{methodLink}</p>
        {viewLocations}
      </div>
    );
  } else {
    const model = readinessModel(t, page.readiness, locale);
    const c = page.readiness.condition;
    body = (
      <>
        <div className={styles.top}>
          <Panel className={styles.index} aria-labelledby="province-index">
            <h2 id="province-index" className={styles.panelTitle}>{t('province.index')}</h2>
            <p className={styles.value}>{model.value}{page.readiness.index === null ? null : <span className={styles.outOf}> / 100</span>}</p>
            {model.note ? <p className={styles.note}>{model.note}</p> : null}
            <p className={styles.small}>{model.used}</p>
            {page.readiness.index === null
              ? <p className={styles.small}>{t('province.condition', { min: c.min_verified_locations, months: c.contact_window_months, count: c.verified_locations })}</p>
              : null}
            <p className={styles.small}>{methodLink}</p>
          </Panel>
          <Panel className={styles.trend} aria-labelledby="province-trend">
            <h2 id="province-trend" className={styles.panelTitle}>{t('province.trend')}</h2>
            <p className={styles.muted}>{model.trend}</p>
          </Panel>
          <Panel className={styles.peers} aria-labelledby="province-peers">
            <h2 id="province-peers" className={styles.panelTitle}>{t('province.peers')}</h2>
            <ul className={styles.list}>
              {page.region_peers.map((p) => (
                <li key={p.slug} className={styles.peer}>
                  <a href={`/provinces/${p.slug}`} className={styles.link}>{p.name}</a>
                  <span className={p.index === null ? styles.muted : styles.peerValue}>{p.index === null ? t('province.not_enough') : indexText(p.index, locale)}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <div className={styles.bottom}>
          <Panel padding="large" className={styles.components}>
            <DataTable
              caption={t('province.components')}
              rowKey="key"
              rows={model.components}
              columns={[
                { key: 'label', label: t('province.col.component') },
                { key: 'raw', label: t('province.col.raw') },
                { key: 'score', label: t('province.col.score'), align: 'end' },
                { key: 'n', label: t('province.col.n'), align: 'end', render: (row) => (
                  <span className={styles.sample}>{row.n}{row.small ? <Badge tone="warning" label={row.small} /> : null}</span>
                ) }
              ]}
            />
          </Panel>
          <div className={styles.side}>
            <Panel aria-labelledby="province-featured">
              <h2 id="province-featured" className={styles.panelTitle}>{t('province.featured')}</h2>
              {page.featured.length ? (
                <ul className={styles.list}>
                  {page.featured.map((l) => (
                    <li key={l.slug}>
                      <a href={`/locations/${l.slug}`} className={styles.link}>{locale === 'vi' ? l.name_vi : l.name_en}</a>
                      {l.interested_projects ? <span className={styles.muted}> · {t('province.featured.interest', { count: l.interested_projects })}</span> : null}
                    </li>
                  ))}
                </ul>
              ) : <p className={styles.muted}>{t('province.featured.none')}</p>}
            </Panel>
            <Panel aria-labelledby="province-suppliers">
              <h2 id="province-suppliers" className={styles.panelTitle}>{t('province.suppliers')}</h2>
              {page.suppliers.length ? (
                <ul className={styles.list}>
                  {page.suppliers.map((o) => <li key={o.slug}><a href={`/partners/${o.slug}`} className={styles.link}>{o.name}</a></li>)}
                </ul>
              ) : <p className={styles.muted}>{t('province.suppliers.none')}</p>}
            </Panel>
            {viewLocations}
          </div>
        </div>
        <p className={styles.small} data-updated="">{t('province.updated', { time: dateTime(page.readiness.computed_at, locale) })}</p>
      </>
    );
  }

  return (
    <main className={styles.page}>
      <Breadcrumb label={t('ui.breadcrumb')} items={[{ label: t('search.title'), href: '/locations' }, { label: facts.province.name }]} />
      {merger ? <Notice tone="info" role="status">{merger}</Notice> : null}
      <PageHeader title={facts.province.name} lead={guest.merged_note || undefined} />
      {body}
    </main>
  );
}
