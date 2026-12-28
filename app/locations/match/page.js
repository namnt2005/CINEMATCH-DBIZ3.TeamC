'use client';
// SC-15 Describe a scene (/locations/match): description → *What the system understood* (catalogue values only,
// each one removable, SR-092) → planned month → SC-14. The model only extracts; the server scores (SR-091).
// Look: Light v4 tokens and app/components/ui/. States of the frames: 01 Describe empty, 02 Describe sample,
// 03 Extracting, 04 Confirm criteria, 05 Network retry (only when Gemini and the rule-based extractor both fail,
// X-10), 06 Fallback confirmation, 07 No understood attributes, 08 Edited criteria.
// Interactions 3 and 5 (specs/011-m3-compare): a chip label, or *Change* on a mapping line, opens the catalogue
// values of the same group; only those values can be chosen (FR-012, SR-092, SR-093). Nothing is written.
import React, { useState } from 'react';
import {
  DEFAULT_SHOOT_MONTH,
  monthOptions,
  monthFromExtraction,
  monthFromSelect,
  searchQuery,
  extractionChips,
  extractorLabel,
  withoutChips,
  chipOptions,
  changeChip,
  mappingLines,
  valueLabel
} from './match-view.js';
import { useT } from '../../../lib/i18n/client.js';
import PageHeader from '../../components/ui/page-header.js';
import Panel from '../../components/ui/panel.js';
import TextArea from '../../components/ui/text-area.js';
import Button from '../../components/ui/button.js';
import Chip from '../../components/ui/chip.js';
import Notice from '../../components/ui/notice.js';
import FilterDropdown from '../../components/ui/filter-dropdown.js';
import Dialog from '../../components/ui/dialog.js';
import Select from '../../components/ui/select.js';
import EmptyState from '../../components/ui/empty-state.js';
import ErrorState from '../../components/ui/error-state.js';
import LoadingState from '../../components/ui/loading-state.js';
import { cx } from '../../components/ui/cx.js';
import styles from '../locations.module.css';

export default function SceneMatchPage() {
  const t = useT();
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [extractedData, setExtractedData] = useState(null);
  const [error, setError] = useState(null);
  const [shootMonth, setShootMonth] = useState(DEFAULT_SHOOT_MONTH);
  const [removed, setRemoved] = useState([]);
  // The chip being changed ({ kind, value, label }) and the value picked in the dialog
  const [editing, setEditing] = useState(null);
  const [choice, setChoice] = useState('');
  const [announce, setAnnounce] = useState('');

  const handleAnalyze = async () => {
    if (!description || description.trim().length < 10) {
      setError('match.error.too_short');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/locations/extract-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description })
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error === 'VALIDATION_ERROR' ? 'match.error.too_short' : 'match.error.failed');
      }

      const data = await res.json();
      setExtractedData(data);
      setRemoved([]);
      setAnnounce('');
      // BR-003: a description without a month leaves the field empty, even after an earlier one had a month
      setShootMonth(monthFromExtraction(data));
    } catch (err) {
      setError(err.message.startsWith('match.error.') ? err.message : 'match.error.failed');
    } finally {
      setLoading(false);
    }
  };

  const edited = withoutChips(extractedData, removed);
  const chips = extractedData ? extractionChips(edited, t) : [];

  const catalog = extractedData?.catalog;
  const lines = extractedData ? mappingLines(edited) : [];

  const openChange = (chip) => { setEditing(chip); setChoice(chip.value); };

  const applyChange = () => {
    if (!editing) return;
    const { extraction, refused } = changeChip(extractedData, { kind: editing.kind, from: editing.value, to: choice }, catalog);
    setEditing(null);
    if (refused) return;
    setExtractedData(extraction);
    // A value the user removed earlier and now picks again is shown again
    const key = editing.kind === 'scene' || editing.kind === 'time' ? `${editing.kind}-${choice}` : editing.kind;
    setRemoved(r => r.filter(k => k !== key));
    setAnnounce(t('match.change.done', { value: valueLabel(editing.kind, choice, t) }));
  };

  const handleSearch = () => {
    if (!edited || !edited.attributes || chips.length === 0) return;

    window.location.href = `/locations${searchQuery(edited, shootMonth)}`;
  };

  const tooShort = error === 'match.error.too_short';
  const failed = error === 'match.error.failed';

  return (
    <main className={cx(styles.page, styles.narrow)}>
      <PageHeader title={t('match.title')} lead={t('match.lead')}
        actions={<Button variant="text" href="/locations">{t('match.by_filters')}</Button>} />

      <div className={styles.matchLayout}>
        <Panel padding="large" className={styles.stack}>
          <TextArea id="scene-desc" rows={6} label={t('match.label')} value={description} placeholder={t('match.placeholder')}
            onChange={(e) => setDescription(e.target.value)} disabled={loading}
            counter={t('match.length', { count: description.length })} error={tooShort ? t('match.error.too_short') : null} />
          <div className={styles.actions}>
            <Button onClick={handleAnalyze} disabled={description.length < 10} busy={loading}>
              {loading ? t('match.analyzing') : t('match.analyze')}
            </Button>
          </div>
        </Panel>

        <Panel padding="large" aria-labelledby="understood" className={styles.stack}>
          <div>
            <h2 id="understood" className={styles.panelTitle}>{t('match.understood')}</h2>
            {/* Which extractor answered, for testers (Gemini or rule-based) */}
            {extractedData && !loading ? <p className={styles.small}>{extractorLabel(extractedData, t)}</p> : null}
          </div>

          {loading ? (
            <LoadingState label={t('match.analyzing')} lines={7} />
          ) : failed ? (
            <ErrorState title={t('match.retry.title')} text={t('match.retry.text')} onRetry={handleAnalyze} retryLabel={t('ui.retry')} />
          ) : !extractedData ? (
            <p className={styles.muted}>{t('match.understood.empty')}</p>
          ) : (
            <>
              {/* Gemini unavailable: the rule-based extractor answered (frame 06, X-10) */}
              {extractedData.fallback ? <Notice tone="info" title={t('match.fallback.title')}>{t('match.fallback.text')}</Notice> : null}

              {/* Values outside the catalogue were dropped (F-M3-12, SR-093) */}
              {extractedData.rejected && extractedData.rejected.length > 0 ? (
                <Notice tone="warning" title={t('match.rejected')}>{extractedData.rejected.map(v => `“${v}”`).join(', ')}</Notice>
              ) : null}

              {/* Mapped synonyms, announced (SC-15 §8) */}
              {lines.length > 0 ? (
                <Notice tone="warning" role="status" title={t('match.synonyms')}>
                  <ul className={styles.mappingList}>
                    {lines.map(line => (
                      <li key={line.key} className={styles.mappingLine}>
                        <span>
                          {t('match.synonym_item', { original: line.original, mapped: valueLabel('scene', line.mapped, t) })}
                          {line.changed_by_user ? ` ${t('match.change.by_you')}` : ''}
                        </span>
                        {catalog ? (
                          <Button variant="text" size="small" aria-haspopup="dialog"
                            aria-label={t('match.change.line_label', { original: line.original })}
                            onClick={() => openChange({ ...line.chip, label: line.original })}>
                            {t('match.change.button')}
                          </Button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </Notice>
              ) : null}

              {chips.length === 0 ? (
                <EmptyState icon="search" title={t('match.empty.title')} text={t('match.empty.text')}
                  action={<Button variant="outline" size="small" href="/locations">{t('match.by_filters')}</Button>} />
              ) : (
                <div className={styles.chips}>
                  {chips.map(chip => (
                    <Chip key={chip.key} label={chip.label} removeLabel={t('match.chip.remove', { label: chip.label })}
                      onRemove={() => setRemoved(r => [...r, chip.key])}
                      onEdit={catalog ? () => openChange(chip) : undefined}
                      editLabel={t('match.change.chip_label', { label: chip.label })} />
                  ))}
                </div>
              )}

              {/* The result of a change, read by screen readers (SC-15 §8) */}
              <p role="status" className="visually-hidden">{announce}</p>

              <FilterDropdown id="shoot-month" label={t('match.month_label')}
                value={shootMonth === null ? '' : String(shootMonth)}
                onChange={(e) => setShootMonth(monthFromSelect(e.target.value))}
                options={monthOptions(t).map(option => ({ value: option.value, label: option.label }))} />

              <div className={cx(styles.actions, styles.stickyAction)}>
                <Button onClick={handleSearch} disabled={chips.length === 0} icon="arrow">{t('match.find')}</Button>
              </div>
            </>
          )}
        </Panel>
      </div>

      <Dialog open={editing !== null} onClose={() => setEditing(null)} onConfirm={applyChange}
        title={t('match.change.title', { label: editing?.label || '' })}
        confirmLabel={t('match.change.apply')} cancelLabel={t('ui.cancel')}>
        {editing ? (
          <Select id="change-value" label={t('match.change.label')} value={choice}
            onChange={(e) => setChoice(e.target.value)}
            options={chipOptions(editing, catalog, t).map(o => ({ value: o.value, label: o.label }))} />
        ) : null}
        <p className={styles.small}>{t('match.change.hint')}</p>
      </Dialog>
    </main>
  );
}
