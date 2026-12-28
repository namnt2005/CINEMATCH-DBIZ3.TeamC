'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { statusLabel, availabilityLabel, rowAction, publishState, verifiedLine, slugNotice } from './admin-locations-view.js';
import { useT } from '../../../lib/i18n/client.js';
import { sceneLabel } from '../../locations/labels.js';
import Panel from '../../components/ui/panel.js';
import Button from '../../components/ui/button.js';
import Badge from '../../components/ui/badge.js';
import Chip from '../../components/ui/chip.js';
import SearchField from '../../components/ui/search-field.js';
import FilterDropdown from '../../components/ui/filter-dropdown.js';
import DataTable from '../../components/ui/data-table.js';
import TextField from '../../components/ui/text-field.js';
import TextArea from '../../components/ui/text-area.js';
import Select from '../../components/ui/select.js';
import FormRow from '../../components/ui/form-row.js';
import Notice from '../../components/ui/notice.js';
import Dialog from '../../components/ui/dialog.js';
import EmptyState from '../../components/ui/empty-state.js';
import LoadingState from '../../components/ui/loading-state.js';
import styles from '../staff.module.css';

/*
 * SC-35 Admin — Locations, in the order of docs/screens/screen-spec-SC-35.md §3:
 * navigation and menu (#1–#2: the shared admin menu in ui/workspace-shell, X-06) → title and counts (#3) → filters
 * (#4–#6) → location table (#7–#11, ui/data-table) → editor: the 20 fields (#13–#16, X-11) → photos, read-only (#17,
 * #20–#22) → authority contact and verification (#18–#19) → blocked reason, Save, Publish / Unpublish (#23–#25) → audit
 * note (#26). Publish stays disabled with its reason while the contact is not verified; Unpublish hides the location
 * (nothing is deleted, BR-008). Verify and Unpublish ask first in ui/dialog.
 */

const API = '/api/admin/locations';
const SCENE_TYPES = ['karst', 'river', 'village', 'rice_field', 'sea', 'floating_village', 'cave', 'jungle', 'old_town', 'market', 'rice_terrace', 'mountain', 'dunes', 'mangrove'];
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const BANNER_TONE = { error: 'danger', warn: 'warning', success: 'success' };
const STATUS_TONE = { awaiting_contact: 'warning', published: 'success', unpublished: 'neutral' };

const EMPTY_FORM = {
  name_vi: '', name_en: '', province_id: '', district: '', lat: '', lng: '', airport_km: '',
  scene_types: [], desc_vi: '', desc_en: '', crew_capacity: '', lodging_20km: '', grid_power: '', truck_access: '',
  months_to_avoid: null, permit_complexity: '', restriction_note: '', availability: 'open',
  night_shooting_allowed: '', rainy_months: null
};
const EMPTY_CONTACT = { authority_name: '', contact_name: '', contact_phone: '', contact_email: '' };

// ---- form <-> API values ------------------------------------------------------------------------

const yesNoToForm = (v) => (v === true ? 'yes' : v === false ? 'no' : '');
const yesNoFromForm = (v) => (v === 'yes' ? true : v === 'no' ? false : null);
const numOrNull = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
// Inputs and selects hold text, so numbers are kept as text in the form (no false "changed" state)
const asText = (v) => (v === null || v === undefined ? '' : String(v));

function formFromDetail(d) {
  return {
    name_vi: d.name_vi ?? '', name_en: d.name_en ?? '', province_id: asText(d.province_id), district: d.district ?? '',
    lat: asText(d.lat), lng: asText(d.lng), airport_km: asText(d.airport_km), scene_types: d.scene_types || [],
    desc_vi: d.desc_vi ?? '', desc_en: d.desc_en ?? '', crew_capacity: d.crew_capacity ?? '',
    lodging_20km: yesNoToForm(d.lodging_20km), grid_power: yesNoToForm(d.grid_power), truck_access: yesNoToForm(d.truck_access),
    months_to_avoid: d.months_to_avoid, permit_complexity: d.permit_complexity ?? '', restriction_note: d.restriction_note ?? '',
    availability: d.availability ?? 'open', night_shooting_allowed: d.night_shooting_allowed ?? '', rainy_months: d.rainy_months
  };
}

function payloadFromForm(f) {
  return {
    name_vi: f.name_vi, name_en: f.name_en, province_id: numOrNull(f.province_id), district: f.district || null,
    lat: numOrNull(f.lat), lng: numOrNull(f.lng), airport_km: numOrNull(f.airport_km), scene_types: f.scene_types,
    desc_vi: f.desc_vi, desc_en: f.desc_en, crew_capacity: f.crew_capacity || null,
    lodging_20km: yesNoFromForm(f.lodging_20km), grid_power: yesNoFromForm(f.grid_power), truck_access: yesNoFromForm(f.truck_access),
    months_to_avoid: f.months_to_avoid, permit_complexity: f.permit_complexity || null, restriction_note: f.restriction_note || null,
    availability: f.availability || null, night_shooting_allowed: f.night_shooting_allowed || null, rainy_months: f.rainy_months
  };
}

const contactFromDetail = (c) => (c
  ? { authority_name: c.authority_name, contact_name: c.contact_name, contact_phone: c.contact_phone, contact_email: c.contact_email ?? '' }
  : EMPTY_CONTACT);
const contactPayload = (c) => ({ ...c, contact_email: c.contact_email.trim() === '' ? null : c.contact_email });
const isBlank = (c) => Object.values(c).every(v => String(v).trim() === '');

async function call(path, method = 'GET', body) {
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

// ---- small building blocks ------------------------------------------------------------------------

/** API error → text in the user's language: the field codes of a 422, else the error code (FR-006). */
function fieldErrors(t, data) {
  const out = {};
  for (const [field, code] of Object.entries(data.field_codes || {})) {
    out[field] = t(code.key, { ...(code.vars || {}), label: t(`admin.field.${field}`) });
  }
  for (const field of Object.keys(data.fields || {})) if (!out[field]) out[field] = t('admin.error.invalid');
  return out;
}
const apiError = (t, data, fallback) => (data?.error ? t(`admin.api.${data.error}`) : t(fallback));

// BR-003: "No data yet" (null) is not "none recorded" ([])
function MonthPicker({ label, value, onChange, error, noneLabel }) {
  const t = useT();
  const recorded = Array.isArray(value);
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>{label}</legend>
      <Select label={t('admin.months.mode')} value={recorded ? 'recorded' : 'unknown'} error={error}
        onChange={e => onChange(e.target.value === 'recorded' ? [] : null)}
        options={[{ value: 'unknown', label: t('admin.months.unknown') }, { value: 'recorded', label: t('admin.months.recorded') }]} />
      {recorded ? (
        <div className={styles.months}>
          {MONTHS.map(m => {
            const on = value.includes(m);
            return <Chip key={m} label={String(m)} selected={on} onClick={() => onChange(on ? value.filter(x => x !== m) : [...value, m].sort((x, y) => x - y))} />;
          })}
        </div>
      ) : null}
      {recorded && value.length === 0 ? <p className={styles.small}>{noneLabel}</p> : null}
    </fieldset>
  );
}

// ---- the screen -------------------------------------------------------------------------------------

export default function AdminLocationsClient({ provinces, staffName }) {
  const t = useT();
  // useT() returns a new function on every render; the loaders read it through a ref so that they do not change
  // (and re-run the list effect) on every render, which re-fetched the list without end.
  const tRef = useRef(t);
  tRef.current = t;
  const [list, setList] = useState({ counts: null, locations: [] });
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState(null);
  const [filters, setFilters] = useState({ status: '', q: '', province_id: '' });

  const [selectedId, setSelectedId] = useState(null); // location id, 'new', or null
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [savedForm, setSavedForm] = useState(EMPTY_FORM);
  const [contact, setContact] = useState(EMPTY_CONTACT);
  const [savedContact, setSavedContact] = useState(EMPTY_CONTACT);
  const [errors, setErrors] = useState({});
  const [contactErrors, setContactErrors] = useState({});
  const [banner, setBanner] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== '')).toString();
    const res = await call(`${API}${qs ? `?${qs}` : ''}`);
    setLoading(false);
    if (res.ok) { setList(res.data); setListError(null); } else setListError(apiError(tRef.current, res.data, 'admin.error.load_list'));
  }, [filters]);

  useEffect(() => { loadList(); }, [loadList]);

  const loadDetail = useCallback(async (id) => {
    const res = await call(`${API}/${id}`);
    if (!res.ok) { setBanner({ type: 'error', text: apiError(tRef.current, res.data, 'admin.error.load_one') }); return null; }
    setDetail(res.data);
    const f = formFromDetail(res.data);
    setForm(f); setSavedForm(f);
    const c = contactFromDetail(res.data.authority_contact);
    setContact(c); setSavedContact(c);
    setErrors({}); setContactErrors({});
    return res.data;
  }, []);

  const open = async (id) => { setBanner(null); setSelectedId(id); await loadDetail(id); };
  const openNew = () => {
    setBanner(null); setSelectedId('new'); setDetail(null);
    setForm(EMPTY_FORM); setSavedForm(EMPTY_FORM); setContact(EMPTY_CONTACT); setSavedContact(EMPTY_CONTACT);
    setErrors({}); setContactErrors({});
  };

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e && e.target ? e.target.value : e }));
  const setC = (field) => (e) => setContact(c => ({ ...c, [field]: e.target.value }));
  const formDirty = JSON.stringify(form) !== JSON.stringify(savedForm);
  const contactDirty = JSON.stringify(contact) !== JSON.stringify(savedContact);

  // SC-35 #24: Save the location fields, then the contact when it changed
  async function save() {
    setBusy(true); setBanner(null);
    let id = selectedId;
    let slugText = null; // R3: *Slug đã được đặt thành …* when a reserved slug got a suffix
    if (id === 'new' || formDirty) {
      const res = id === 'new' ? await call(API, 'POST', payloadFromForm(form)) : await call(`${API}/${id}`, 'PUT', payloadFromForm(form));
      if (!res.ok) {
        setBusy(false);
        if (res.status === 422) { setErrors(fieldErrors(t, res.data)); setBanner({ type: 'error', text: t('admin.banner.check_fields') }); }
        else if (res.data.error === 'SLUG_TAKEN') { const key = 'admin.api.SLUG_TAKEN'; setErrors({ name_en: t(key) }); setBanner({ type: 'error', text: t(key) }); }
        else setBanner({ type: 'error', text: t('admin.banner.save_failed') });
        return;
      }
      setErrors({});
      if (id === 'new') { id = res.data.location_id; setSelectedId(id); slugText = slugNotice(res.data, t); }
    }
    if (contactDirty && !isBlank(contact)) {
      const res = await call(`${API}/${id}/authority-contact`, 'PUT', contactPayload(contact));
      if (!res.ok) {
        await loadDetail(id); setContact(contact); // keep what was typed
        setBusy(false);
        setContactErrors(fieldErrors(t, res.data));
        setBanner({ type: 'error', text: t('admin.banner.contact_failed') });
        return;
      }
    }
    await loadDetail(id); await loadList();
    setBusy(false);
    setBanner({ type: 'success', text: slugText ? `${t('admin.banner.saved')} ${slugText}` : t('admin.banner.saved') });
  }

  async function verify() {
    setDialog(null); setBusy(true);
    const res = await call(`${API}/${selectedId}/authority-contact/verify`, 'POST');
    if (res.ok) {
      const d = await loadDetail(selectedId); await loadList();
      setBanner({ type: 'success', text: t('admin.banner.verified', { line: verifiedLine(d.authority_contact, t) }) });
    } else setBanner({ type: 'error', text: apiError(t, res.data, 'admin.error.verify') });
    setBusy(false);
  }

  async function publish(id = selectedId) {
    setBusy(true); setBanner(null);
    const res = await call(`${API}/${id}/publish`, 'POST');
    if (id === selectedId) await loadDetail(id);
    await loadList();
    setBusy(false);
    if (res.ok) {
      const name = (list.locations.find(l => l.location_id === id) || detail || {}).name_en || t('admin.the_location');
      setBanner({ type: 'success', text: t('admin.banner.published', { name }) });
    } else {
      // SC-35 Error state: refused by the database (BR-004) — red strip with blocked_reason
      setBanner({ type: 'error', text: res.data.blocked_reason
        ? t('admin.banner.publish_refused', { reason: publishState({ can_publish: false, blocked_reason: res.data.blocked_reason }, t).reason })
        : apiError(t, res.data, 'admin.error.publish') });
    }
  }

  async function unpublish() {
    const { id, reason } = dialog;
    setDialog(null); setBusy(true); setBanner(null);
    const res = await call(`${API}/${id}/unpublish`, 'POST', { reason });
    if (id === selectedId) await loadDetail(id);
    await loadList();
    setBusy(false);
    setBanner(res.ok
      ? { type: 'success', text: t('admin.banner.unpublished') }
      : { type: 'error', text: apiError(t, res.data, 'admin.error.unpublish') });
  }

  const askUnpublish = (row) => setDialog({
    kind: 'unpublish', id: row.location_id, reason: '', confirmLabel: t('admin.action.unpublish'),
    title: t('admin.dialog.unpublish_title', { name: row.name_en }),
    text: t('admin.dialog.unpublish_text')
  });
  const askVerify = () => setDialog({
    kind: 'verify', confirmLabel: t('admin.dialog.verify_confirm'), title: t('admin.dialog.verify_title'),
    text: t('admin.dialog.verify_text', { name: staffName })
  });

  function onRowAction(row) {
    const a = rowAction(row.intake_status);
    if (a.action === 'unpublish') askUnpublish(row);
    else if (a.action === 'publish') publish(row.location_id);
    else open(row.location_id);
  }

  const counts = list.counts;
  const editing = selectedId !== null;
  const pub = detail ? publishState(detail, t) : { disabled: true, reason: t('admin.publish.save_first') };
  const contactSaved = Boolean(detail?.authority_contact);
  const canVerify = contactSaved && !detail.authority_contact.contact_verified && !contactDirty;

  const req = { required: true, requiredLabel: t('ui.required') };
  const yesNo = [{ value: 'yes', label: t('detail.yes') }, { value: 'no', label: t('detail.no') }];
  const statusFilters = [['', t('admin.filter.all'), counts?.all], ['awaiting_contact', statusLabel('awaiting_contact', t), counts?.awaiting_contact],
    ['published', statusLabel('published', t), counts?.published], ['unpublished', statusLabel('unpublished', t), counts?.unpublished]];
  const emptyText = counts && counts.all === 0 ? t('admin.empty.none') : filters.status ? t('admin.empty.status') : t('admin.empty.search');
  const columns = [
    { key: 'name', label: t('admin.table.location'), render: (row) => (
      <span className={styles.stackTight}>
        {row.intake_status === 'published'
          ? <a href={`/locations/${row.slug}`} target="_blank" rel="noreferrer" className={styles.link}>{row.name_en}</a>
          : <strong>{row.name_en}</strong>}
        <span className={styles.small} lang="vi">{row.name_vi}</span>
      </span>
    ) },
    { key: 'province', label: t('admin.table.province'), render: (row) => row.province },
    { key: 'status', label: t('admin.table.status'), render: (row) => <Badge tone={STATUS_TONE[row.intake_status] || 'neutral'} label={statusLabel(row.intake_status, t)} /> },
    { key: 'availability', label: t('admin.table.availability'), render: (row) => availabilityLabel(row.availability, t) },
    { key: 'contact', label: t('admin.table.contact'), render: (row) => (
      <Badge tone={row.contact_verified ? 'success' : 'warning'} label={row.contact_verified ? t('admin.contact.verified_short') : t('admin.contact.not_verified')} />
    ) },
    { key: 'photos', label: t('admin.table.photos'), render: (row) => (row.pending_photo_count ? t('admin.photos.count_pending', { count: row.photo_count, pending: row.pending_photo_count }) : row.photo_count) },
    { key: 'action', label: t('admin.table.action'), align: 'end', render: (row) => {
      const action = rowAction(row.intake_status, t);
      return (
        <span className={styles.actions}>
          <Button variant={action.action === 'edit' ? 'outline' : 'secondary'} size="compact" disabled={busy} onClick={() => onRowAction(row)}
            aria-current={row.location_id === selectedId ? 'true' : undefined}>{action.label}</Button>
          {action.action !== 'edit' ? <Button variant="text" size="compact" onClick={() => open(row.location_id)}>{t('admin.action.edit')}</Button> : null}
        </span>
      );
    } }
  ];
  const publishBlocked = formDirty || contactDirty ? t('admin.publish.save_changes') : pub.disabled ? pub.reason : '';

  return (
    <div className={styles.page}>
      {/* #3 counts by status, #4 New location */}
      <div className={`${styles.row} ${styles.between}`}>
        <p className={styles.muted}>{counts ? t('admin.counts', counts) : ''}</p>
        <Button size="small" onClick={openNew}>+ {t('admin.new')}</Button>
      </div>

      {/* #5 Status filter, #6 search and province */}
      <div role="group" aria-label={t('admin.filter.status')} className={styles.chips}>
        {statusFilters.map(([value, label, n]) => (
          <Chip key={value || 'all'} label={n !== undefined ? `${label} ${n}` : label} selected={filters.status === value}
            onClick={() => setFilters(f => ({ ...f, status: value }))} />
        ))}
      </div>
      <div className={styles.filters}>
        <SearchField label={t('admin.filter.search')} placeholder={t('admin.filter.search_placeholder')} maxLength={200}
          value={filters.q} onChange={e => setFilters(f => ({ ...f, q: e.target.value }))} />
        <FilterDropdown label={t('admin.field.province_id')} value={filters.province_id} onChange={e => setFilters(f => ({ ...f, province_id: e.target.value }))}
          options={[{ value: '', label: t('admin.filter.all_provinces') }, ...provinces.map(p => ({ value: String(p.province_id), label: p.name }))]} />
      </div>

      {/* #7 Location table (#8 status, #9 contact verification, #10 photos, #11 row action) */}
      {listError ? <Notice tone="danger" title={listError} /> : loading && list.locations.length === 0 ? <LoadingState label={t('admin.loading')} lines={3} /> : (
        <DataTable caption={t('admin.title')} captionHidden columns={columns} rows={list.locations} rowKey="location_id"
          empty={<EmptyState icon="map" title={emptyText} />} />
      )}

      {banner ? <Notice tone={BANNER_TONE[banner.type] || 'info'} title={banner.text} /> : null}

      {/* #12 Location editor */}
      {editing ? (
        <section aria-labelledby="editor-title" className={styles.stack}>
          <div className={styles.stackTight}>
            <h2 id="editor-title" className={styles.sectionTitle}>{selectedId === 'new' ? t('admin.new') : detail ? detail.name_en : t('admin.loading')}</h2>
            {detail ? <p className={styles.small}>{t('admin.editor.status', { status: statusLabel(detail.intake_status, t), slug: detail.slug })}</p> : null}
            {selectedId === 'new' ? <p className={styles.small}>{t('admin.editor.new_note')}</p> : null}
          </div>

          {/* #13 Names, province, district, coordinates */}
          <Panel aria-labelledby="sec-place">
            <div className={styles.stack}>
              <h3 id="sec-place" className={styles.subTitle}>{t('admin.section.place')}</h3>
              <FormRow columns={2}>
                <TextField label={t('admin.field.name_vi')} {...req} maxLength={200} value={form.name_vi} onChange={set('name_vi')} error={errors.name_vi} />
                <TextField label={t('admin.field.name_en')} {...req} maxLength={200} value={form.name_en} onChange={set('name_en')} error={errors.name_en} />
              </FormRow>
              <FormRow columns={2}>
                <Select label={t('admin.field.province_id')} {...req} value={form.province_id} onChange={set('province_id')} error={errors.province_id}
                  placeholder={t('admin.choose')} options={provinces.map(p => ({ value: String(p.province_id), label: p.name }))} />
                <TextField label={t('admin.field.district')} maxLength={120} value={form.district} onChange={set('district')} error={errors.district} />
              </FormRow>
              <FormRow columns={2}>
                <TextField label={t('admin.field.lat')} {...req} inputMode="decimal" value={form.lat} onChange={set('lat')} hint={t('admin.hint.lat')} error={errors.lat} />
                <TextField label={t('admin.field.lng')} {...req} inputMode="decimal" value={form.lng} onChange={set('lng')} hint={t('admin.hint.lng')} error={errors.lng} />
              </FormRow>
            </div>
          </Panel>

          {/* #14 Scene types */}
          <Panel aria-labelledby="sec-scenes">
            <fieldset className={styles.fieldset} aria-describedby={errors.scene_types ? 'scene-error' : undefined}>
              <legend id="sec-scenes" className={styles.subTitle}>{t('admin.field.scene_types')} <span className={styles.small}>({t('ui.required')})</span></legend>
              <div className={styles.chips}>
                {SCENE_TYPES.map(type => {
                  const on = form.scene_types.includes(type);
                  return <Chip key={type} label={sceneLabel(t, type)} selected={on}
                    onClick={() => setForm(f => ({ ...f, scene_types: on ? f.scene_types.filter(x => x !== type) : [...f.scene_types, type] }))} />;
                })}
              </div>
              {errors.scene_types ? <p id="scene-error" role="alert" className={styles.small}>{errors.scene_types}</p> : null}
            </fieldset>
          </Panel>

          {/* #15 Logistics, season, permit complexity and availability */}
          <Panel aria-labelledby="sec-logistics">
            <div className={styles.stack}>
              <h3 id="sec-logistics" className={styles.subTitle}>{t('admin.section.logistics')}</h3>
              <FormRow columns={2}>
                <Select label={t('admin.field.crew_capacity')} {...req} value={form.crew_capacity} onChange={set('crew_capacity')} error={errors.crew_capacity}
                  placeholder={t('admin.choose')} options={['u15', '15_50', 'o50'].map(c => ({ value: c, label: t(`crew.${c}`) }))} />
                <TextField label={t('admin.field.airport_km_unit')} inputMode="numeric" value={form.airport_km} onChange={set('airport_km')} error={errors.airport_km} />
              </FormRow>
              <FormRow columns={3}>
                {['lodging_20km', 'grid_power', 'truck_access'].map(field => (
                  <Select key={field} label={t(`admin.field.${field}`)} {...req} value={form[field]} onChange={set(field)} error={errors[field]}
                    placeholder={t('admin.choose')} options={yesNo} />
                ))}
              </FormRow>
              <FormRow columns={3}>
                <Select label={t('admin.field.permit_complexity')} {...req} value={form.permit_complexity} onChange={set('permit_complexity')} error={errors.permit_complexity}
                  placeholder={t('admin.choose')} options={['low', 'medium', 'high'].map(v => ({ value: v, label: t(`detail.permit.${v}`) }))} />
                <Select label={t('admin.field.availability')} {...req} value={form.availability} onChange={set('availability')} error={errors.availability}
                  hint={t('admin.hint.availability')} options={['open', 'survey_in_progress', 'paused'].map(v => ({ value: v, label: t(`availability.${v}`) }))} />
                <Select label={t('admin.field.night_shooting_allowed')} value={form.night_shooting_allowed} onChange={set('night_shooting_allowed')} error={errors.night_shooting_allowed}
                  placeholder={t('admin.months.unknown')} options={['yes', 'no', 'ask'].map(v => ({ value: v, label: t(`admin.night.${v}`) }))} />
              </FormRow>
              <FormRow columns={2}>
                <MonthPicker label={t('admin.field.months_to_avoid')} value={form.months_to_avoid} error={errors.months_to_avoid} noneLabel={t('admin.months.none_avoid')}
                  onChange={v => setForm(f => ({ ...f, months_to_avoid: v }))} />
                <MonthPicker label={t('admin.field.rainy_months')} value={form.rainy_months} error={errors.rainy_months} noneLabel={t('admin.months.none_rainy')}
                  onChange={v => setForm(f => ({ ...f, rainy_months: v }))} />
              </FormRow>
            </div>
          </Panel>

          {/* #16 Descriptions and restriction note */}
          <Panel aria-labelledby="sec-descriptions">
            <div className={styles.stack}>
              <h3 id="sec-descriptions" className={styles.subTitle}>{t('admin.section.descriptions')}</h3>
              <FormRow columns={2}>
                <TextArea label={t('admin.field.desc_vi')} {...req} rows={4} value={form.desc_vi} onChange={set('desc_vi')} error={errors.desc_vi} />
                <TextArea label={t('admin.field.desc_en')} {...req} rows={4} value={form.desc_en} onChange={set('desc_en')} error={errors.desc_en} />
              </FormRow>
              <TextArea label={t('admin.field.restriction_note')} rows={2} value={form.restriction_note} onChange={set('restriction_note')} error={errors.restriction_note} />
            </div>
          </Panel>

          {/* #17 Photos (#20 status, #21 source and usage right, #22 upload — deferred, decision D3) */}
          <Panel aria-labelledby="sec-photos">
            <div className={styles.stackTight}>
              <h3 id="sec-photos" className={styles.subTitle}>{t('admin.section.photos')}</h3>
              {detail?.photos?.length ? (
                <ul className={styles.bullets}>
                  {detail.photos.map(ph => <li key={ph.image_url}><strong>{t(`admin.photo_status.${ph.status}`)}</strong> · {ph.image_source} · {ph.usage_right}</li>)}
                </ul>
              ) : <p className={styles.small}>{t('admin.photos.none')}</p>}
              <div className={styles.row}>
                <Button variant="outline" size="small" disabled aria-describedby="photos-later">+ {t('admin.photos.add')}</Button>
                <span id="photos-later" className={styles.small}>{t('admin.photos.later')}</span>
              </div>
            </div>
          </Panel>

          {/* #18 Local authority contact, #19 verification */}
          <Panel aria-labelledby="sec-contact">
            <div className={styles.stack}>
              <h3 id="sec-contact" className={styles.subTitle}>{t('location.contact.title')}</h3>
              <FormRow columns={2}>
                <TextField label={t('admin.field.authority_name')} {...req} maxLength={200} value={contact.authority_name} onChange={setC('authority_name')} error={contactErrors.authority_name} />
                <TextField label={t('admin.field.contact_name')} {...req} maxLength={120} value={contact.contact_name} onChange={setC('contact_name')} error={contactErrors.contact_name} />
              </FormRow>
              <FormRow columns={2}>
                <TextField label={t('admin.field.contact_phone')} {...req} maxLength={20} value={contact.contact_phone} onChange={setC('contact_phone')} error={contactErrors.contact_phone} />
                <TextField type="email" label={t('admin.field.contact_email')} maxLength={254} value={contact.contact_email} onChange={setC('contact_email')} error={contactErrors.contact_email} />
              </FormRow>
              <div className={styles.row}>
                <Badge tone={detail?.authority_contact?.contact_verified && !contactDirty ? 'success' : 'warning'}
                  label={contactDirty ? t('admin.contact.changed') : verifiedLine(detail?.authority_contact || null, t)} />
                <Button variant="secondary" size="small" disabled={!canVerify} busy={busy && dialog?.kind === 'verify'} onClick={askVerify}>{t('admin.contact.verify')}</Button>
              </div>
            </div>
          </Panel>

          {/* #23 Publish blocked reason, #24 Save, #25 Publish / Unpublish */}
          <div className={styles.stackTight}>
            <div className={styles.actions}>
              <Button variant="outline" busy={busy} disabled={!formDirty && !contactDirty && selectedId !== 'new'} onClick={save}>{t('admin.save')}</Button>
              {detail?.intake_status === 'published' ? (
                <Button variant="outline" disabled={busy} onClick={() => askUnpublish(detail)}>{t('admin.action.unpublish')}</Button>
              ) : (
                <Button disabled={pub.disabled || busy || formDirty || contactDirty} aria-describedby={publishBlocked ? 'publish-reason' : undefined} onClick={() => publish()}>
                  {detail?.intake_status === 'unpublished' ? t('admin.action.publish_again') : t('admin.action.publish')}
                </Button>
              )}
            </div>
            {detail?.intake_status !== 'published' && publishBlocked ? <p id="publish-reason" className={styles.small}>{publishBlocked}</p> : null}
          </div>

          {/* #26 Audit note */}
          <p className={styles.caption}>{t('admin.audit_note')}</p>
        </section>
      ) : null}

      <Dialog open={Boolean(dialog)} onClose={() => setDialog(null)} busy={busy}
        onConfirm={() => (dialog?.kind === 'unpublish' ? unpublish() : verify())}
        tone={dialog?.kind === 'unpublish' ? 'danger' : 'default'} title={dialog?.title || ''}
        confirmLabel={dialog?.confirmLabel} cancelLabel={t('admin.dialog.cancel')}>
        {dialog ? (
          <div className={styles.stackTight}>
            <p className={styles.text}>{dialog.text}</p>
            {dialog.kind === 'unpublish' ? (
              <TextArea label={t('admin.dialog.reason')} rows={2} value={dialog.reason} onChange={e => { const reason = e.target.value; setDialog(d => ({ ...d, reason })); }} />
            ) : null}
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
