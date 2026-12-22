'use client';
// Invite a partner (BR-003): an existing organisation or a new one (layer 1 fields), the invited address, then the list
// of invitations with their state. The one-time link goes only to the email; this page never sees it.
import { useState } from 'react';
import { useT } from '../../../../lib/i18n/client.js';
import { SERVICE_GROUPS } from '../../../../lib/partners/service-groups.js';
import Panel from '../../../components/ui/panel.js';
import Button from '../../../components/ui/button.js';
import TextField from '../../../components/ui/text-field.js';
import Select from '../../../components/ui/select.js';
import Checkbox from '../../../components/ui/checkbox.js';
import Chip from '../../../components/ui/chip.js';
import RadioGroup from '../../../components/ui/radio-group.js';
import FormRow from '../../../components/ui/form-row.js';
import Notice from '../../../components/ui/notice.js';
import Badge from '../../../components/ui/badge.js';
import DataTable from '../../../components/ui/data-table.js';
import EmptyState from '../../../components/ui/empty-state.js';
import styles from '../../staff.module.css';

const vnDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const EMPTY = { org_name: '', legal_form: '', hq_province: '', service_groups: [], provinces: [] };

export default function InviteForm({ organisations, initial, provinces }) {
  const t = useT();
  const [mode, setMode] = useState(organisations.length ? 'existing' : 'new');
  const [orgId, setOrgId] = useState(organisations[0]?.org_id ?? '');
  const [org, setOrg] = useState(EMPTY);
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState(initial);
  const set = (k, v) => setOrg(o => ({ ...o, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setMessage(null);
    const body = mode === 'existing' ? { org_id: orgId, email } : { org: { ...org, hq_province: org.hq_province ? Number(org.hq_province) : null }, email };
    const res = await fetch('/api/admin/partner-invitations', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (res?.status === 201) {
      setMessage({ ok: out.email === 'sent', text: t(`invitations.sent.${out.email}`) });
      setEmail('');
      setOrg(EMPTY);
      const again = await fetch('/api/admin/partner-invitations').catch(() => null);
      if (again?.ok) setList((await again.json()).invitations);
      return;
    }
    if (out.fields) setErrors(out.fields);
    setMessage({ ok: false, text: t(out.error === 'INVITATION_OPEN' ? 'invitations.error.open' : 'invitations.error.failed') });
  }

  const err = (k) => (errors[k] ? t(errors[k]) : undefined);
  const toggleIn = (k, value) => set(k, org[k].includes(value) ? org[k].filter(x => x !== value) : [...org[k], value]);
  const STATE_TONE = { open: 'info', accepted: 'success', expired: 'neutral' };
  return (
    <div className={styles.page}>
      <Panel as="form" onSubmit={submit} noValidate padding="large" aria-labelledby="invite-form">
        <div className={styles.stack}>
          <h2 id="invite-form" className={styles.sectionTitle}>{t('invitations.submit')}</h2>
          <RadioGroup legend={t('invitations.field.organisation')} name="mode" direction="horizontal" value={mode} onChange={e => setMode(e.target.value)}
            options={[{ value: 'existing', label: t('invitations.mode.existing'), disabled: !organisations.length }, { value: 'new', label: t('invitations.mode.new') }]} />
          {mode === 'existing' ? (
            <Select label={t('invitations.field.organisation')} value={orgId} onChange={e => setOrgId(e.target.value)} error={err('org_id')}
              options={organisations.map(o => ({ value: o.org_id, label: o.org_name }))} />
          ) : (
            <>
              <TextField label={t('org.field.name')} value={org.org_name} maxLength={200} onChange={e => set('org_name', e.target.value)} error={err('org_name')} />
              <FormRow columns={2}>
                <TextField label={t('org.field.legal_form')} value={org.legal_form} maxLength={60} onChange={e => set('legal_form', e.target.value)} error={err('legal_form')} />
                <Select label={t('org.field.hq_province')} value={String(org.hq_province)} onChange={e => set('hq_province', e.target.value)} placeholder="—"
                  options={provinces.map(p => ({ value: String(p.province_id), label: p.name }))} />
              </FormRow>
              <fieldset className={styles.fieldset} aria-describedby={errors.service_groups ? 'groups-error' : undefined}>
                <legend className={styles.legend}>{t('org.field.service_groups')}</legend>
                <div className={styles.chips}>
                  {SERVICE_GROUPS.map(g => <Chip key={g} label={t(`partners.group.${g}`)} selected={org.service_groups.includes(g)} onClick={() => toggleIn('service_groups', g)} />)}
                </div>
                {errors.service_groups ? <p id="groups-error" role="alert" className={styles.small}>{err('service_groups')}</p> : null}
              </fieldset>
              <fieldset className={styles.fieldset} aria-describedby={errors.provinces ? 'provinces-error' : undefined}>
                <legend className={styles.legend}>{t('org.field.provinces')}</legend>
                <div className={`${styles.scrollBox} ${styles.choices}`}>
                  {provinces.map(p => <Checkbox key={p.province_id} label={p.name} checked={org.provinces.includes(p.province_id)} onChange={() => toggleIn('provinces', p.province_id)} />)}
                </div>
                {errors.provinces ? <p id="provinces-error" role="alert" className={styles.small}>{err('provinces')}</p> : null}
              </fieldset>
            </>
          )}
          <TextField type="email" label={t('invitations.field.email')} value={email} maxLength={254} onChange={e => setEmail(e.target.value)}
            hint={t('invitations.note')} error={err('email')} />
          {message ? <Notice tone={message.ok ? 'success' : 'danger'} title={message.text} /> : null}
          <div className={styles.actions}><Button type="submit" busy={busy}>{t('invitations.submit')}</Button></div>
        </div>
      </Panel>

      <section aria-labelledby="sent-list" className={styles.stack}>
        <h2 id="sent-list" className={styles.sectionTitle}>{t('invitations.list.title')}</h2>
        <DataTable caption={t('invitations.list.title')} captionHidden rows={list} rowKey="invitation_id"
          empty={<EmptyState icon="search" title={t('invitations.list.empty')} />}
          columns={[
            { key: 'org', label: t('invitations.col.organisation'), render: (i) => i.org_name },
            { key: 'email', label: t('invitations.col.email'), render: (i) => <span className={styles.breakAnywhere}>{i.email}</span> },
            { key: 'state', label: t('invitations.col.state'), render: (i) => <Badge tone={STATE_TONE[i.state] || 'neutral'} label={t(`invitations.state.${i.state}`)} /> },
            { key: 'dates', label: t('invitations.col.dates'), render: (i) => t('invitations.list.dates', { sent: vnDate(i.invited_at), until: vnDate(i.expires_at) }) }
          ]} />
      </section>
    </div>
  );
}
