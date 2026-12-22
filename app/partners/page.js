import { headers } from 'next/headers';
import { getSession } from '../../lib/auth/session.js';
import { getI18n } from '../../lib/i18n/server.js';
import { listDirectory } from '../../lib/db/partners.js';
import { getAllProvinces } from '../../lib/db/locations.js';
import { validateDirectoryQuery } from '../../lib/partners/input.js';
import { filtersFromSearch, searchFromFilters, showLanguageFilter, memberLine, initials, showNotVerified } from './directory-view.js';
import { projectParam, withProject, requestHref } from './project-param.js';
import { projectContext } from './project-context.js';
import { ProjectWorkspace } from '../projects/[id]/project-nav.js';
import PageHeader from '../components/ui/page-header.js';
import Panel from '../components/ui/panel.js';
import Button from '../components/ui/button.js';
import Badge from '../components/ui/badge.js';
import SearchField from '../components/ui/search-field.js';
import FilterDropdown from '../components/ui/filter-dropdown.js';
import Checkbox from '../components/ui/checkbox.js';
import HiddenField from '../components/ui/hidden-field.js';
import EmptyState from '../components/ui/empty-state.js';
import FiltersToggle from './filters-toggle.js';
import styles from './partners.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('partners.meta.title')} · CINEMATCH` };
}

const LANGUAGES = ['en', 'ko', 'ja', 'zh', 'fr', 'de'];

/**
 * SC-19 Partner directory (/partners), M4 FR-002, FR-005, FR-006: filters live in the URL; works without JavaScript.
 * Opened from a project (?project=, X-05) it shows the project workspace with *Partners* marked and keeps project=
 * on every link, in the filter form and through the sign-in of *Send request*.
 */
export default async function PartnersPage({ searchParams }) {
  const session = await getSession({ headers: headers() });
  const signedIn = Boolean(session.isAuthenticated && session.userId);
  const { t } = await getI18n();
  const projectId = projectParam(searchParams);
  const raw = filtersFromSearch(new URLSearchParams(Object.entries(searchParams || {}).filter(([k]) => k !== 'project')));
  const checked = validateDirectoryQuery(raw);
  const filters = checked.ok ? checked.value : { q: '', group: null, province: null, language: null, verified_only: true };
  const [{ groups, organisations }, provinces, project] = await Promise.all([
    listDirectory(session, filters), getAllProvinces().catch(() => []), projectContext(session, projectId)
  ]);
  const provinceName = Object.fromEntries(provinces.map(p => [Number(p.province_id), p.name]));
  const linkFor = (patch) => withProject(`/partners${(s => (s ? `?${s}` : ''))(searchFromFilters({ ...raw, ...patch }))}`, projectId);
  const groupOptions = [{ value: '', label: t('partners.filter.all_groups') }, ...groups.map(g => ({ value: g.value, label: `${t(`partners.group.${g.value}`)} (${g.count})` }))];

  const body = (
    <div className={styles.main}>
      <PageHeader title={t('partners.title')} lead={t('partners.purpose')} />

      <Panel as="div">
        <form method="get" action="/partners" role="search" aria-label={t('partners.search')}>
          {projectId ? <HiddenField name="project" value={projectId} /> : null}
          <FiltersToggle>
            <div className={styles.filterFields}>
              <SearchField label={t('partners.search')} name="q" defaultValue={raw.q} maxLength={80} placeholder={t('partners.search')} />
              <FilterDropdown label={t('partners.filter.province')} name="province" defaultValue={raw.province}
                options={[{ value: '', label: t('partners.filter.any_province') }, ...provinces.map(p => ({ value: String(p.province_id), label: p.name }))]} />
              {showLanguageFilter(signedIn) ? (
                <FilterDropdown label={t('partners.filter.language')} name="language" defaultValue={raw.language}
                  options={[{ value: '', label: t('partners.filter.any_language') }, ...LANGUAGES.map(l => ({ value: l, label: l.toUpperCase() }))]} />
              ) : <p className={styles.small}>{t('partners.filter.signin_for_language')}</p>}
              <div className={styles.mobileOnly}>
                <FilterDropdown label={t('partners.filter.groups')} name="group" defaultValue={raw.group} options={groupOptions} />
              </div>
            </div>
            <div className={styles.filterEnd}>
              <Checkbox label={t('partners.filter.verified_only')} name="verified_only" value="true" defaultChecked={raw.verified_only} />
              <HiddenField name="verified_only" value="false" />
              <Button type="submit" size="small">{t('partners.filter.apply')}</Button>
            </div>
          </FiltersToggle>
        </form>
      </Panel>

      <div className={styles.directory}>
        <nav aria-label={t('partners.filter.groups')} className={styles.desktopOnly}>
          <Panel as="div">
            <h2 className={styles.subTitle}>{t('partners.filter.groups')}</h2>
            <ul className={styles.groupList}>
              <li><a href={linkFor({ group: '' })} className={styles.groupLink} aria-current={!raw.group ? 'true' : undefined}>{t('partners.filter.all_groups')}</a></li>
              {groups.map(g => (
                <li key={g.value}>
                  <a href={linkFor({ group: g.value })} className={styles.groupLink} aria-current={raw.group === g.value ? 'true' : undefined}>
                    <span>{t(`partners.group.${g.value}`)}</span><span className={styles.count}>{g.count}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Panel>
        </nav>

        <section aria-live="polite" className={styles.results} aria-label={t('partners.title')}>
          <p className={styles.muted}>{t('partners.count', { n: organisations.length })}</p>
          {organisations.length === 0 ? (
            <EmptyState icon="search" title={t('partners.empty')}
              action={<Button variant="outline" href={withProject('/partners', projectId)}>{t('partners.empty.clear')}</Button>} />
          ) : (
            <ul className={styles.plainList}>
              {organisations.map(o => {
                const line = memberLine(o);
                return (
                  <li key={o.slug}>
                    <Panel as="article" className={styles.orgCard}>
                      <span aria-hidden="true" className={styles.initials}>{initials(o.org_name)}</span>
                      <div className={styles.orgBody}>
                        <h2 className={styles.cardTitle}><a href={withProject(`/partners/${o.slug}`, projectId)} className={styles.orgName}>{o.org_name}</a></h2>
                        <div className={styles.row}>
                          {o.verified ? <Badge tone="success" label={`✓ ${t('partners.verified', { month: o.verified_month })}`} /> : null}
                          {showNotVerified(o, raw.verified_only) ? <Badge tone="warning" label={t('partners.not_verified')} /> : null}
                        </div>
                        <p className={styles.text}>{o.service_groups.map(g => t(`partners.group.${g}`)).join(' · ')}</p>
                        <p className={styles.small}>{t('partners.provinces', { names: o.provinces.map(p => provinceName[p] || p).join(', ') })}</p>
                        <p className={styles.small}>
                          {line ? t('partners.member_line', { count: line.count, languages: line.languages.join(', ') }) : t('partners.member_line_signin')}
                        </p>
                      </div>
                      <div className={styles.orgAction}>
                        <Button size="small" href={requestHref(o.slug, signedIn, projectId)}>{t('partners.send_request')}</Button>
                      </div>
                    </Panel>
                  </li>
                );
              })}
            </ul>
          )}
          <Panel as="aside" tone="sage" aria-labelledby="verified-explainer">
            <div className={styles.stackTight}>
              <h2 id="verified-explainer" className={styles.subTitle}>{t('partners.explainer.title')}</h2>
              <p className={styles.text}>{t('partners.explainer.text')}</p>
              <ul className={styles.bullets}>
                <li>{t('partners.checked.what')}</li>
                <li>{t('partners.checked.not')}</li>
              </ul>
              <p className={styles.caption}>{t('partners.checked.draft')}</p>
            </div>
          </Panel>
        </section>
      </div>
    </div>
  );

  if (!project) return <main className={styles.page}>{body}</main>;
  return <ProjectWorkspace t={t} projectId={project.project_id} current="partners" project={project}>{body}</ProjectWorkspace>;
}
