'use client';
// SC-21 in the order of docs/screens/screen-spec-SC-21.md: title and status (#2), verification strip (#3), layer 1
// (#4–#7), layer 2 (#8, #10, #11), layer 3 (#12–#14), Preview as (#15), Save (#17), Deactivate (#18). The three sections
// say who sees them (SR-321); the badge and the Article 13 flag are read-only (SR-326). Deactivation asks in a
// ui/dialog with the typed name. Every text from lib/i18n.
import { useState } from 'react';
import { useT } from '../../../lib/i18n/client.js';
import Notice from '../../components/ui/notice.js';
import PageHeader from '../../components/ui/page-header.js';
import Panel from '../../components/ui/panel.js';
import Badge from '../../components/ui/badge.js';
import Button from '../../components/ui/button.js';
import TextField from '../../components/ui/text-field.js';
import TextArea from '../../components/ui/text-area.js';
import Select from '../../components/ui/select.js';
import Checkbox from '../../components/ui/checkbox.js';
import Chip from '../../components/ui/chip.js';
import FormRow from '../../components/ui/form-row.js';
import Tabs, { TabPanel } from '../../components/ui/tabs.js';
import Dialog from '../../components/ui/dialog.js';
import styles from '../partners.module.css';
import { SERVICE_GROUPS } from '../../../lib/partners/service-groups.js';
import { canSave, changedFields, previewAs, PORTFOLIO_HINT } from './partner-view.js';

const vnDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const lines = (s) => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
const commas = (s) => String(s || '').split(',').map(x => x.trim()).filter(Boolean);

const ORG_KEYS = ['org_name', 'legal_form', 'founded_year', 'hq_province', 'service_groups', 'provinces'];
const MEMBER_KEYS = ['capability_desc_en', 'capability_desc_vi', 'working_languages', 'portfolio'];
const pick = (obj, keys) => Object.fromEntries(keys.filter(k => k in obj).map(k => [k, obj[k]]));

function draftOf(mine) {
  // M10 D1: a submission waiting for VFDA review is shown in the form, over the live values it will replace
  const sub = mine.submission?.fields || {};
  const o = { ...mine.organisation, ...pick(sub, ORG_KEYS) }; const m = { ...(mine.member || {}), ...pick(sub, MEMBER_KEYS) }; const p = mine.private || {};
  return { org_name: o.org_name, legal_form: o.legal_form, founded_year: o.founded_year ?? '', hq_province: o.hq_province ?? '', service_groups: o.service_groups || [],
    provinces: (o.provinces || []).map(Number), capability_desc_en: m.capability_desc_en || '', capability_desc_vi: m.capability_desc_vi || '',
    working_languages: m.working_languages || [], portfolio: m.portfolio || [],
    rate_card: Array.isArray(p.rate_card) ? p.rate_card.map(({ item, amount, unit }) => ({ item, amount, unit })) : [], past_clients: p.past_clients || [], direct_contact: p.direct_contact || '' };
}

export default function OrgForm({ initial, provinces }) {
  const t = useT();
  const [mine, setMine] = useState(initial);
  const base = draftOf(mine);
  const [draft, setDraft] = useState(base);
  const [preview, setPreview] = useState('guest');
  const [status, setStatus] = useState(null);
  const [typed, setTyped] = useState('');
  const [typedError, setTypedError] = useState(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setDraft(d => ({ ...d, [k]: v }));
  const org = mine.organisation;
  const v = mine.verification;
  const normalised = { ...draft, founded_year: draft.founded_year === '' ? null : Number(draft.founded_year), hq_province: draft.hq_province === '' ? null : Number(draft.hq_province) };
  const normalisedBase = { ...base, founded_year: base.founded_year === '' ? null : Number(base.founded_year), hq_province: base.hq_province === '' ? null : Number(base.hq_province) };
  const deactivated = org.org_status === 'deactivated';
  const toggleIn = (k, value) => set(k, draft[k].includes(value) ? draft[k].filter(x => x !== value) : [...draft[k], value]);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const body = Object.fromEntries(changedFields(normalisedBase, normalised).map(k => [k, normalised[k]]));
    const res = await fetch('/api/partners/me', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    if (res?.ok) { const next = await res.json(); setMine(next); setDraft(draftOf(next)); setStatus({ ok: true, text: t('org.saved') }); }
    else setStatus({ ok: false, text: t('org.save_failed') });
  }
  async function deactivate() {
    if (typed.trim() !== org.org_name.trim()) { setTypedError(t('org.error.typed_name')); return; }
    setBusy(true);
    const res = await fetch('/api/partners/me/deactivate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ typed_name: typed }) }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (res?.ok) {
      setAsking(false);
      setStatus({ ok: true, text: t('org.deactivate.done', { n: body.withdrawn }) });
      setMine(m => ({ ...m, organisation: { ...m.organisation, org_status: 'deactivated' } }));
    } else setTypedError(t(body.fields?.typed_name || 'org.error.typed_name'));
  }

  const verificationText = v.status === 'pending' ? t('org.verification.pending')
    : v.status === 'approved' && v.verified_until ? t('org.verification.approved', { date: vnDate(v.verified_until) })
      : v.status === 'rejected' ? t('org.verification.rejected', { reason: v.reason || '—' }) : t('org.verification.none');

  return (
    <div className={styles.main}>
      <PageHeader eyebrow={t('org.title')} title={org.org_name}
        lead={<Badge tone={deactivated ? 'neutral' : 'success'} label={t(`org.status.${org.org_status || 'active'}`)} />} />

      <Notice tone={v.status === 'rejected' ? 'warning' : v.status === 'approved' ? 'success' : 'info'} title={verificationText}
        action={v.status !== 'pending' ? <Button variant="outline" size="small" href="/partners/me/verify">{t('org.verification.link')}</Button> : null} />
      {mine.submission ? (
        <Notice tone="warning" title={t('org.pending_review')}>
          {t('org.pending_review.since', { date: vnDate(mine.submission.submitted_at), time: String(mine.submission.submitted_at || '').slice(11, 16) })}
        </Notice>
      ) : null}
      <p className={styles.small}>{t('org.readonly')} {t('org.moderation_note')}</p>

      <form onSubmit={save} className={styles.stack}>
        <Panel padding="large">
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>{t('org.section.public')}</legend>
            <TextField label={t('org.field.name')} value={draft.org_name} maxLength={200} onChange={e => set('org_name', e.target.value)} />
            <FormRow columns={3}>
              <TextField label={t('org.field.legal_form')} value={draft.legal_form} maxLength={60} onChange={e => set('legal_form', e.target.value)} />
              <TextField label={t('org.field.founded_year')} inputMode="numeric" value={draft.founded_year} onChange={e => set('founded_year', e.target.value.replace(/\D/g, '').slice(0, 4))} />
              <Select label={t('org.field.hq_province')} value={String(draft.hq_province)} onChange={e => set('hq_province', e.target.value)} placeholder="—"
                options={provinces.map(p => ({ value: String(p.province_id), label: p.name }))} />
            </FormRow>
            <fieldset className={styles.fieldset}>
              <legend className={styles.subTitle}>{t('org.field.service_groups')}</legend>
              <div className={styles.chips}>
                {SERVICE_GROUPS.map(g => <Chip key={g} label={t(`partners.group.${g}`)} selected={draft.service_groups.includes(g)} onClick={() => toggleIn('service_groups', g)} />)}
              </div>
            </fieldset>
            <fieldset className={styles.fieldset}>
              <legend className={styles.subTitle}>{t('org.field.provinces')}</legend>
              <div className={`${styles.scrollBox} ${styles.choices}`}>
                {provinces.map(p => <Checkbox key={p.province_id} label={p.name} checked={draft.provinces.includes(p.province_id)} onChange={() => toggleIn('provinces', p.province_id)} />)}
              </div>
            </fieldset>
          </fieldset>
        </Panel>

        <Panel padding="large">
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>{t('org.section.member')}</legend>
            <FormRow columns={2}>
              <TextArea label={t('org.field.capability_en')} rows={4} value={draft.capability_desc_en} onChange={e => set('capability_desc_en', e.target.value)} />
              <TextArea label={t('org.field.capability_vi')} rows={4} value={draft.capability_desc_vi} onChange={e => set('capability_desc_vi', e.target.value)} />
            </FormRow>
            <TextField label={t('org.field.languages')} value={draft.working_languages.join(', ')} onChange={e => set('working_languages', commas(e.target.value.toLowerCase()))} />
            <TextArea label={t('org.field.portfolio')} rows={3} value={draft.portfolio.join('\n')} onChange={e => set('portfolio', lines(e.target.value))} hint={t(PORTFOLIO_HINT)} />
          </fieldset>
        </Panel>

        <Panel padding="large">
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>{t('org.section.private')}</legend>
            <TextArea label={t('org.field.rate_card')} rows={3} value={draft.rate_card.map(r => `${r.item}; ${r.amount}; ${r.unit}`).join('\n')}
              onChange={e => set('rate_card', lines(e.target.value).map(l => { const [item, amount, unit] = l.split(';').map(x => (x || '').trim()); return { item, amount: Number(amount), unit }; }))} />
            <TextField label={t('org.field.past_clients')} value={draft.past_clients.join(', ')} onChange={e => set('past_clients', commas(e.target.value))} />
            <TextField label={t('org.field.direct_contact')} value={draft.direct_contact} maxLength={200} onChange={e => set('direct_contact', e.target.value)} />
          </fieldset>
        </Panel>

        {status ? <Notice tone={status.ok ? 'success' : 'danger'} title={status.text} /> : null}
        <div className={styles.actions}>
          <Button type="submit" disabled={!canSave(normalisedBase, normalised) || deactivated} busy={busy && !asking}>{t('org.save')}</Button>
        </div>
      </form>

      <Panel aria-labelledby="preview">
        <div className={styles.stack}>
          <h2 id="preview" className={styles.sectionTitle}>{t('org.preview')}</h2>
          <Tabs label={t('org.preview')} idPrefix="preview" value={preview} onChange={setPreview}
            items={['guest', 'member', 'accepted'].map(k => ({ id: k, label: t(`org.preview.${k}`) }))} />
          {['guest', 'member', 'accepted'].map(k => (
            <TabPanel key={k} id={k} value={preview} idPrefix="preview">
              <p className={styles.text}>{t('org.preview.layers', { list: Object.entries(previewAs(mine, k).layers).filter(([, open]) => open).map(([l]) => t(`partners.layer.${l}`)).join(', ') })}</p>
            </TabPanel>
          ))}
        </div>
      </Panel>

      {!deactivated ? (
        <Panel aria-labelledby="deactivate">
          <div className={styles.stackTight}>
            <h2 id="deactivate" className={styles.sectionTitle}>{t('org.deactivate.title')}</h2>
            <p className={styles.text}>{t('org.deactivate.text')}</p>
            <div className={styles.actions}>
              <Button variant="outline" onClick={() => { setTyped(''); setTypedError(null); setAsking(true); }}>{t('org.deactivate.button')}</Button>
            </div>
          </div>
        </Panel>
      ) : null}

      <Dialog open={asking} onClose={() => setAsking(false)} onConfirm={deactivate} tone="danger" busy={busy}
        title={t('org.deactivate.title')} confirmLabel={t('org.deactivate.button')} cancelLabel={t('ui.cancel')}>
        <div className={styles.stackTight}>
          <p className={styles.text}>{t('org.deactivate.text')}</p>
          <TextField label={t('org.field.name')} value={typed} onChange={e => { setTyped(e.target.value); setTypedError(null); }} error={typedError || undefined} />
        </div>
      </Dialog>
    </div>
  );
}
