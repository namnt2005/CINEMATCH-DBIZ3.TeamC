'use client';
// SC-14 Location suggestions (/locations): search box, crew and month filters, the scene types chosen on SC-15 as
// removable chips, result cards with score, availability and the reasons they match (SC-002, BR-002).
// Every filter is kept in the page URL (use-filter-state.js). Look: Light v4 tokens and app/components/ui/.
// States: Default, Filters open (below 1024 px), Loading, Empty, Error. Opened from a project (project=, X-05) it sits
// in the project workspace (page.js) and keeps project= in the URL and on its links.
import React, { useState, useEffect } from 'react';
import { deserializeFilterState, serializeFilterState } from './use-filter-state.js';
import { useT } from '../../lib/i18n/client.js';
import { availabilityText, reasonText, sceneLabel } from './labels.js';
import { COMPARE_AND_SHORTLIST } from './feature-flags.js';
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
                  score={t('search.score', { score: loc.score })}
                  status={loc.availability ? <StatusBadge status={loc.availability} label={availabilityText(t, loc.availability)} /> : null}
                  reasonsLabel={t('search.why')}
                  reasons={(loc.match_reason_codes || []).map(code => reasonText(t, code))}
                  placeholder={t('detail.no_photos')}
                  actions={COMPARE_AND_SHORTLIST ? (
                    <>
                      <Button variant="outline" size="small">{t('search.compare')}</Button>
                      <Button variant="outline" size="small">{t('search.shortlist')}</Button>
                    </>
                  ) : null}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </Root>
  );
}
