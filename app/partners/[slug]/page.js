import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getSession } from '../../../lib/auth/session.js';
import { getI18n } from '../../../lib/i18n/server.js';
import { getProfile } from '../../../lib/db/partners.js';
import { getAllProvinces } from '../../../lib/db/locations.js';
import { isSlug } from '../../../lib/api/partners.js';
import { layerIndicator, requestAction, art13Badge, initials } from '../directory-view.js';
import { projectParam, withProject, loginHref, requestHref } from '../project-param.js';
import { projectContext } from '../project-context.js';
import { ProjectWorkspace } from '../../projects/[id]/project-nav.js';
import Breadcrumb from '../../components/ui/breadcrumb.js';
import Panel from '../../components/ui/panel.js';
import Button from '../../components/ui/button.js';
import Badge from '../../components/ui/badge.js';
import Notice from '../../components/ui/notice.js';
import ContactGate from '../../components/ui/contact-gate.js';
import styles from '../partners.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('partners.meta.title')} · CINEMATCH` };
}

const vnDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const rateRows = (card) => (Array.isArray(card) ? card : Object.entries(card || {}).map(([item, amount]) => ({ item, amount, unit: '—' })));

/**
 * SC-20 Partner profile (/partners/[slug]), M4 FR-002..FR-004, BR-001: each block is a layer the database returned;
 * the page never opens a layer itself. Keeps project= (X-05) on its links and the sign-in.
 */
export default async function PartnerProfilePage({ params, searchParams }) {
  if (!isSlug(params.slug)) notFound();
  const session = await getSession({ headers: headers() });
  const signedIn = Boolean(session.isAuthenticated && session.userId);
  const { t, locale } = await getI18n();
  const projectId = projectParam(searchParams);
  const profile = await getProfile(session, params.slug).catch((e) => (e?.code === 'NOT_FOUND' ? null : Promise.reject(e)));
  if (!profile) notFound();
  const [allProvinces, project] = await Promise.all([getAllProvinces().catch(() => []), projectContext(session, projectId)]);
  const provinces = Object.fromEntries(allProvinces.map(p => [Number(p.province_id), p.name]));
  const p = profile.public;
  const action = requestAction(profile.my_request, signedIn, p.slug, { active: p.active });
  const actionHref = action.kind === 'send' ? requestHref(p.slug, signedIn, projectId) : action.href;
  const badge = art13Badge(p);
  const m = profile.member;
  const capability = m ? (locale === 'vi' ? m.capability_desc_vi : m.capability_desc_en) || m.capability_desc_en || m.capability_desc_vi : null;
  const here = withProject(`/partners/${p.slug}`, projectId);
  const firstGroup = p.service_groups[0];

  const body = (
    <div className={styles.main}>
      <Breadcrumb label={t('ui.breadcrumb')} items={[
        { label: t('partners.profile.breadcrumb'), href: withProject('/partners', projectId) },
        ...(firstGroup ? [{ label: t(`partners.group.${firstGroup}`), href: withProject(`/partners?group=${firstGroup}`, projectId) }] : []),
        { label: p.org_name }
      ]} />

      <Panel as="header" padding="large" className={styles.profileHead}>
        <span aria-hidden="true" className={`${styles.initials} ${styles.initialsLarge}`}>{initials(p.org_name)}</span>
        <div className={styles.stackTight}>
          <h1 className={styles.title}>{p.org_name}</h1>
          <p className={styles.muted}>
            {p.founded_year ? t('partners.profile.legal', { legal_form: p.legal_form, year: p.founded_year, province: provinces[p.hq_province] || '—' })
              : t('partners.profile.legal_no_year', { legal_form: p.legal_form, province: provinces[p.hq_province] || '—' })}
          </p>
          <div className={styles.row}>
            {p.verified ? (
              <>
                <Badge tone="success" label={`✓ ${t('partners.verified', { month: String(p.verified_at).slice(0, 7) })}`} />
                <span className={styles.small}>{t('partners.profile.valid_until', { date: vnDate(p.verified_until) })}</span>
              </>
            ) : <Badge tone="warning" label={t('partners.not_verified')} />}
          </div>
          {badge ? (
            <div className={styles.row}>
              <Badge tone="info" label={t(badge.label)} className={styles.badgeWrap} />
              <span className={styles.small}>{t(badge.disclaimer)}</span>
            </div>
          ) : null}
        </div>
        {action.kind !== 'none' ? (
          <div className={`${styles.actions} ${styles.profileHeadActions}`}>
            <Button href={actionHref}>{t(action.kind === 'view' ? 'partners.view_request' : 'partners.send_request')}</Button>
          </div>
        ) : null}
      </Panel>

      {!p.active ? <Notice tone="warning" title={t('partners.profile.inactive')} /> : null}

      <section aria-labelledby="layers" className={styles.stackTight}>
        <h2 id="layers" className="visually-hidden">{t('partners.layer.title')}</h2>
        <ol className={styles.layers}>
          {layerIndicator(profile.layers).map(l => (
            <li key={l.layer} className={`${styles.layer} ${l.open ? styles.layerOpen : ''}`}>
              <span>{t(`partners.layer.${l.layer}`)}</span>
              <Badge tone={l.open ? 'success' : 'neutral'} label={t(l.open ? 'partners.layer.open' : 'partners.layer.closed')} />
            </li>
          ))}
        </ol>
      </section>

      <div className={styles.columns}>
        <div className={styles.stack}>
          <Panel aria-labelledby="services">
            <div className={styles.stackTight}>
              <h2 id="services" className={styles.sectionTitle}>{t('partners.profile.services')}</h2>
              <p className={styles.text}>{p.service_groups.map(g => t(`partners.group.${g}`)).join(' · ')}</p>
              <p className={styles.small}>{t('partners.provinces', { names: p.provinces.map(x => provinces[x] || x).join(', ') })}</p>
              {m ? <p className={styles.small}>{t('partners.profile.languages', { list: m.working_languages.map(l => l.toUpperCase()).join(', ') || '—' })}</p> : null}
            </div>
          </Panel>

          {m ? (
            <Panel aria-labelledby="capability">
              <div className={styles.stackTight}>
                <h2 id="capability" className={styles.sectionTitle}>{t('partners.profile.capability')}</h2>
                <p className={styles.text}>{capability || t('partners.profile.none')}</p>
                <h3 className={styles.subTitle}>{t('partners.profile.portfolio')}</h3>
                {m.portfolio.length ? <ul className={styles.bullets}>{m.portfolio.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className={styles.text}>{t('partners.profile.none')}</p>}
                <p className={styles.small}>{t('partners.profile.intl_count', { n: m.intl_project_count })}</p>
              </div>
            </Panel>
          ) : p.active ? (
            <ContactGate access="guest" title={t('partners.layer.member')} text={t('partners.profile.signin_member')}
              action={signedIn ? null : <Button variant="outline" size="small" href={loginHref(here)}>{t('login.submit')}</Button>} />
          ) : null}

          {p.active ? (
            profile.private ? (
              <ContactGate access="member" title={t('partners.profile.private')}>
                <div className={styles.stack}>
                  <div className={styles.stackTight}>
                    <h3 className={styles.subTitle}>{t('partners.profile.rate_card')}</h3>
                    <ul className={styles.bullets}>
                      {rateRows(profile.private.rate_card).map((r, i) => <li key={i}>{t('partners.profile.rate_row', { item: r.item, amount: Number(r.amount).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB'), unit: r.unit })}</li>)}
                    </ul>
                  </div>
                  <dl className={styles.dl}>
                    <div><dt>{t('partners.profile.past_clients')}</dt><dd>{profile.private.past_clients.join(', ') || t('partners.profile.none')}</dd></div>
                    <div><dt>{t('partners.profile.direct_contact')}</dt><dd>{profile.private.direct_contact || t('partners.profile.none')}</dd></div>
                  </dl>
                </div>
              </ContactGate>
            ) : <ContactGate access="guest" title={t('partners.profile.private')} text={t('partners.profile.private_locked')} />
          ) : null}
        </div>

        <Panel as="aside" tone="sage" aria-labelledby="checked">
          <div className={styles.stackTight}>
            <h2 id="checked" className={styles.sectionTitle}>{t('partners.checked.title')}</h2>
            <ul className={styles.bullets}>
              <li>{t('partners.checked.what')}</li>
              <li>{t('partners.checked.not')}</li>
            </ul>
            {p.checked ? (
              <>
                <p className={styles.small}>{t('partners.checked.references')}</p>
                <ul className={styles.bullets}>{p.checked.references.map((r, i) => <li key={i}>{r}</li>)}</ul>
              </>
            ) : null}
            <p className={styles.caption}>{t('partners.checked.draft')}</p>
          </div>
        </Panel>
      </div>
    </div>
  );

  if (!project) return <main className={styles.page}>{body}</main>;
  return <ProjectWorkspace t={t} projectId={project.project_id} current="partners" project={project}>{body}</ProjectWorkspace>;
}
