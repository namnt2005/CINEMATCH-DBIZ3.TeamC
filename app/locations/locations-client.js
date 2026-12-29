'use client';
// SC-14 Location suggestions (/locations): search box, crew and month filters, the scene types chosen on SC-15 as
// removable chips, result cards with score, availability and the reasons they match (SC-002, BR-002). The score shows
// only when the URL has a scene description or a criterion (labels.js hasMatchCriteria, live fix 1).
// Every filter is kept in the page URL (use-filter-state.js). Look: Light v4 tokens and app/components/ui/.
// States: Default, Filters open (below 1024 px), Loading, Empty, Error. Opened from a project (project=, X-05) it sits
// in the project workspace (page.js) and keeps project= in the URL and on its links.
// Behind COMPARE_AND_SHORTLIST (specs/011-m3-compare R12): a *Compare* checkbox per card (#9) and the tray (#12,
// *Comparing n / 4*, *View comparison*); a fifth location is refused with a notice (FR-016, spec edge case).
import React, { useState, useEffect } from 'react';
import { deserializeFilterState, serializeFilterState } from './use-filter-state.js';
import { useT } from '../../lib/i18n/client.js';
import { availabilityText, reasonText, sceneLabel, scoreText, photoCredit } from './labels.js';
import { COMPARE_AND_SHORTLIST } from './feature-flags.js';
import { add as addToBasket, remove as removeFromBasket, read as readBasket, write as writeBasket, MAX_COMPARE } from '../../lib/locations/basket.js';
import { compareHref } from './compare/compare-view.js';
import Checkbox from '../components/ui/checkbox.js';
import Notice from '../components/ui/notice.js';
import PageHeader from '../components/ui/page-header.js';
import Button from '../components/ui/button.js';
import SearchField from '../components/ui/search-field.js';
import FilterDropdown from '../components/ui/filter-dropdown.js';
import Chip from '../components/ui/chip.js';
import LocationCard from '../components/ui/location-card.js';
import StatusBadge from '../components/ui/status-badge.js';
import EmptyState from '../components/ui/empty-state.js';
import ErrorState from '../components/ui/error-state.js';
import LoadingState from '../components/ui/loading-state.js';
import { cx } from '../components/ui/cx.js';
import { withProject } from '../partners/project-param.js';
import styles from './locations.module.css';

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export default function LocationsClient({ projectId = null, inWorkspace = false }) {
  const t = useT();
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState({
    q: '',
    scene_types: [],
    crew_size: '',
    shoot_month: null
  });
  const [basket, setBasket] = useState([]);
  const [refused, setRefused] = useState(false);

  // The basket lives in sessionStorage (R1): read once in the browser
  useEffect(() => {
    if (COMPARE_AND_SHORTLIST && typeof window !== 'undefined') setBasket(readBasket(window.sessionStorage));
  }, []);

  const toggleCompare = (slug, checked) => {
    const current = readBasket(window.sessionStorage);
    if (!checked) {
      const next = removeFromBasket(current, slug);
      writeBasket(window.sessionStorage, next);
      setBasket(next);
      setRefused(false);
      return;
    }
    const { slugs, refused: why } = addToBasket(current, slug);
    writeBasket(window.sessionStorage, slugs);
    setBasket(slugs);
    setRefused(why === 'max');
  };

  // Load filters from URL on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const initialFilters = deserializeFilterState(window.location.search);
      setFilters(initialFilters);
      fetchLocations(initialFilters);
    }
  }, []);

  const fetchLocations = async (activeFilters) => {
    setLoading(true);
    setError(null);
    try {
      const qs = serializeFilterState(activeFilters);
      const res = await fetch(`/api/locations/search${qs}`);
      if (!res.ok) {
        throw new Error('search.error');
      }
      const data = await res.json();
      setLocations(data.results || []);
    } catch {
      setError('search.error');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    const updated = { ...filters, [key]: value };
    setFilters(updated);
    if (typeof window !== 'undefined') {
      const qs = serializeFilterState(updated);
      window.history.replaceState({}, '', withProject(`/locations${qs}`, projectId));
    }
    fetchLocations(updated);
  };

  const sceneTypes = filters.scene_types || [];

  const Root = inWorkspace ? 'div' : 'main';
  return (
    <Root className={inWorkspace ? styles.workspaceBody : styles.page}>
      <PageHeader title={t('search.title')} lead={t('search.lead')}
        actions={<Button variant="outline" href={withProject('/locations/match', projectId)}>{t('search.edit_description')}</Button>} />

      <div className={styles.filterBar}>
        <Button variant="outline" className={styles.filterToggle} aria-expanded={filtersOpen} aria-controls="location-filters"
          onClick={() => setFiltersOpen(v => !v)}>
          {t(filtersOpen ? 'ui.filters.close' : 'ui.filters.open')}
        </Button>
        <div id="location-filters" className={cx(styles.filters, !filtersOpen && styles.filtersClosed)}>
          <SearchField label={t('search.placeholder')} placeholder={t('search.placeholder')} value={filters.q || ''}
            onChange={(e) => handleFilterChange('q', e.target.value)} />
          <FilterDropdown label={t('detail.logistics.crew')} value={filters.crew_size || ''}
            onChange={(e) => handleFilterChange('crew_size', e.target.value)}
            options={[{ value: '', label: t('search.crew_any') }, ...['u15', '15_50', 'o50'].map(c => ({ value: c, label: t(`crew.${c}`) }))]} />
          <FilterDropdown label={t('match.month_label')} value={filters.shoot_month ? String(filters.shoot_month) : ''}
            onChange={(e) => handleFilterChange('shoot_month', e.target.value ? parseInt(e.target.value, 10) : null)}
            options={[{ value: '', label: t('month.any') }, ...MONTHS.map(m => ({ value: String(m), label: t('month.n', { month: m }) }))]} />
        </div>
        {sceneTypes.length ? (
          <div className={styles.chips}>
            {sceneTypes.map(type => (
              <Chip key={type} label={sceneLabel(t, type)} removeLabel={t('match.chip.remove', { label: sceneLabel(t, type) })}
                onRemove={() => handleFilterChange('scene_types', sceneTypes.filter(x => x !== type))} />
            ))}
          </div>
        ) : null}
      </div>

      {loading ? (
        <LoadingState label={t('search.loading')} lines={4} />
      ) : error ? (
        <ErrorState title={t(error)} onRetry={() => fetchLocations(filters)} retryLabel={t('ui.retry')} />
      ) : locations.length === 0 ? (
        <EmptyState icon="map" title={t('search.empty.title')} text={t('search.empty.text')}
          action={<Button variant="secondary" href="mailto:scouting@vfda.vn">{t('search.empty.ask')}</Button>} />
      ) : (
        <section aria-labelledby="results-count" className={styles.stack}>
          <p id="results-count" className={styles.count}>{t('search.showing', { count: locations.length })}</p>
          <ul className={styles.cards}>
            {locations.map((loc, idx) => (
              <li key={loc.location_id || idx}>
                <LocationCard
                  name={loc.name_en}
                  subtitle={loc.name_vi}
                  subtitleLang="vi"
                  province={loc.province_name}
                  href={withProject(`/locations/${loc.slug}`, projectId)}
                  score={scoreText(t, filters, loc.score)}
                  status={loc.availability ? <StatusBadge status={loc.availability} label={availabilityText(t, loc.availability)} /> : null}
                  reasonsLabel={t('search.why')}
                  reasons={(loc.match_reason_codes || []).map(code => reasonText(t, code))}
                  image={loc.photo ? { src: loc.photo.image_url, alt: t('detail.photo.alt', { name: loc.name_en }) } : undefined}
                  credit={loc.photo ? photoCredit(t, loc.photo.usage_right) : null}
                  placeholder={t('detail.no_photos')}
                  actions={COMPARE_AND_SHORTLIST ? (
                    <Checkbox id={`compare-${loc.slug}`} label={t('search.compare')} checked={basket.includes(loc.slug)}
                      onChange={(e) => toggleCompare(loc.slug, e.target.checked)} />
                  ) : null}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {COMPARE_AND_SHORTLIST && basket.length > 0 ? (
        <div className={styles.tray} aria-label={t('compare.tray.label')} role="region">
          <p className={styles.count}>{t('compare.tray.count', { count: basket.length, max: MAX_COMPARE })}</p>
          <div role="status" className={styles.trayNotice}>
            {refused ? <Notice tone="warning" role="none">{t('compare.tray.max')}</Notice> : null}
          </div>
          <Button href={compareHref(basket, filters, projectId)} icon="arrow" size="small" disabled={basket.length < 2}>
            {t('compare.tray.view')}
          </Button>
        </div>
      ) : null}
    </Root>
  );
}
