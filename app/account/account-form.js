'use client';
// SC-08 My account, in the order of docs/screens/screen-spec-SC-08.md: title (#2) → profile fields and
// Save (#3–#8) → email, role and Change password (#9–#10) → language (#11) → accepted documents (#12)
// → notifications (#13) → Delete my account (#14–#16); then the error and success states.
// Look: Light v4 tokens and app/components/ui/ (states Edited, Saving, Saved, Save failed,
// Deactivation confirmation). Deleting needs DELETE typed exactly (SR-234) and then a confirmation dialog.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useT, setLocale } from '../../lib/i18n/client.js';
import { formatDate, formatTime } from '../../lib/i18n/format.js';
import { validateAccountPatch } from '../../lib/auth/account-input.js';
import { CREW_ROLES } from '../../lib/auth/signup-input.js';
import AuthFrame from '../components/auth/frame.js';
import { useCountryOptions, postJson } from '../components/auth/fields.js';
import PageHeader from '../components/ui/page-header.js';
import Panel from '../components/ui/panel.js';
import FormRow from '../components/ui/form-row.js';
import TextField from '../components/ui/text-field.js';
import Select from '../components/ui/select.js';
import Button from '../components/ui/button.js';
import Notice from '../components/ui/notice.js';
import LanguageSwitch from '../components/ui/language-switch.js';
import DataTable from '../components/ui/data-table.js';
import Dialog from '../components/ui/dialog.js';
import styles from './account.module.css';

const fromAccount = (a) => ({
  full_name: a.full_name || '', crew_role: a.crew_role || '',
  org_name: a.organisation?.org_name || '', country: a.organisation?.country || '', website: a.organisation?.website || ''
});

export default function AccountForm({ account }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const [saved, setSaved] = useState(fromAccount(account));
  const [form, setForm] = useState(fromAccount(account));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [serverErrors, setServerErrors] = useState({});
  const [resetSent, setResetSent] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);

  const changed = Object.fromEntries(Object.entries(form).filter(([k, v]) => v !== saved[k]));
  const check = validateAccountPatch(changed);
  const canSave = Object.keys(changed).length > 0 && check.ok && !saving;
  const countries = useCountryOptions(locale);
  const set = (name) => (e) => { setForm(f => ({ ...f, [name]: e.target.value })); setServerErrors(s => ({ ...s, [name]: undefined })); };
  const errorOf = (name) => serverErrors[name] || (name in changed && check.errors[name] ? t(check.errors[name]) : null);

  async function save(event) {
    event.preventDefault();
    if (!canSave) return;
    setSaving(true); setNotice(null);
    const res = await fetch('/api/account', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(changed) }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setSaving(false);
    if (res?.ok) {
      const next = fromAccount(data);
      setSaved(next); setForm(next);
      setNotice({ type: 'success', text: t('account.saved') });
      router.refresh(); // the header shows the new name
    } else {
      // Typed values are kept (SC-08 Error state)
      if (data.fields) setServerErrors(Object.fromEntries(Object.entries(data.fields).map(([k, v]) => [k, t(v)])));
      setNotice({ type: 'error', text: t('account.save_failed') });
    }
  }

  async function sendReset() {
    await postJson('/api/auth/forgot-password', { email: account.email });
    setResetSent(true);
  }

  async function deleteAccount() {
    setDeleting(true); setDeleteFailed(false);
    const { status } = await postJson('/api/account/deactivate', { confirm });
    if (status === 200) { window.location.assign('/?account_deleted=1'); return; }
    setDeleting(false); setConfirmOpen(false); setDeleteFailed(true);
  }

  const consentColumns = [
    { key: 'consent_version', label: t('account.documents.version') },
    { key: 'accepted_at', label: t('account.documents.accepted_at'),
      render: (c) => t('notification.when', { date: formatDate(c.accepted_at), time: formatTime(c.accepted_at) }) },
    { key: 'open', label: t('account.documents.open'), render: (c) => (
      <>
        <a href={`/terms?version=${encodeURIComponent(c.consent_version)}`} className={styles.link}>{t('frame.terms')}</a>{' · '}
        <a href={`/privacy?version=${encodeURIComponent(c.consent_version)}`} className={styles.link}>{t('frame.privacy')}</a>
      </>
    ) }
  ];

  return (
    <AuthFrame>
      <div className={styles.page}>
        <PageHeader title={t('account.title')} lead={<p>{t('account.lead')}</p>} />
        <fieldset disabled={deleting} className={styles.fieldset}>
          {deleting ? <Notice tone="info">{t('account.deleting')}</Notice> : null}
          {notice ? <Notice tone={notice.type === 'error' ? 'danger' : 'success'}>{notice.text}</Notice> : null}

          {/* #3–#8 profile and organisation */}
          <Panel padding="large" aria-labelledby="account-profile">
            <h2 id="account-profile" className={styles.sectionTitle}>{t('account.profile')}</h2>
            <form onSubmit={save} noValidate className={styles.form}>
              <FormRow>
                <TextField id="full_name" label={t('signup.full_name')} autoComplete="name" maxLength={120}
                  value={form.full_name} onChange={set('full_name')} error={errorOf('full_name')} />
                <Select id="crew_role" label={t('signup.crew_role')} placeholder={t('signup.crew_role_placeholder')}
                  options={CREW_ROLES.map(r => ({ value: r, label: t(`signup.crew_role.${r}`) }))}
                  value={form.crew_role} onChange={set('crew_role')} error={errorOf('crew_role')} />
              </FormRow>
              {!account.organisation ? <p className={styles.warn}>{t('account.add_organisation')}</p> : null}
              <FormRow>
                <TextField id="org_name" label={t('signup.org_name')} autoComplete="organization" maxLength={200}
                  value={form.org_name} onChange={set('org_name')} error={errorOf('org_name')} />
                <Select id="country" label={t('signup.country')} autoComplete="country" placeholder={t('signup.country_placeholder')}
                  options={countries} value={form.country} onChange={set('country')} error={errorOf('country')} />
              </FormRow>
              <TextField id="website" type="url" autoComplete="url" maxLength={300} placeholder="https://"
                label={<>{t('signup.website')} <span className={styles.note}>{t('signup.optional')}</span></>}
                value={form.website} onChange={set('website')} error={errorOf('website')} />
              <div className={styles.actions}>
                <Button type="submit" disabled={!canSave} busy={saving}>{saving ? t('account.saving') : t('account.save')}</Button>
              </div>
            </form>
          </Panel>

          {/* #9–#10 sign-in: email and role read-only (SR-231, SR-232), Change password (FR-003) */}
          <Panel padding="large" aria-labelledby="account-signin">
            <h2 id="account-signin" className={styles.sectionTitle}>{t('account.sign_in')}</h2>
            <dl className={styles.facts}>
              <dt>{t('signup.email')}</dt>
              <dd>
                {account.email} · <span className={account.email_verified ? styles.verified : styles.notVerified}>
                  {account.email_verified ? t('account.verified') : t('account.not_verified')}
                </span>
              </dd>
              <dt>{t('account.role')}</dt>
              <dd>{t(`role.${account.role}`)} <span className={styles.note}>· {t('account.role_note')}</span></dd>
            </dl>
            {resetSent
              ? <Notice tone="success">{t('forgot.success', { email: account.email })}</Notice>
              : <Button variant="secondary" onClick={sendReset}>{t('account.change_password')}</Button>}
          </Panel>

          {/* #11 language (FR-005): saved to the profile and the cookie, page re-rendered */}
          <Panel padding="large" aria-labelledby="account-language">
            <h2 id="account-language" className={styles.sectionTitle}>{t('account.language')}</h2>
            <LanguageSwitch
              locale={locale} label={t('frame.language')}
              options={[{ value: 'vi', label: t('legal.language.vi') }, { value: 'en', label: t('legal.language.en') }]}
              onChange={(value) => setLocale(value, router, { signedIn: true })}
            />
          </Panel>

          {/* #12 accepted documents, read-only (SR-235, BR-003) */}
          <Panel padding="large" aria-labelledby="account-documents">
            <h2 id="account-documents" className={styles.sectionTitle}>{t('account.documents')}</h2>
            <DataTable columns={consentColumns} rows={account.consents} rowKey="consent_version"
              caption={t('account.documents')} captionHidden
              empty={<p className={styles.text}>{t('legal.record.none')}</p>} />
          </Panel>

          {/* #13 notifications */}
          <Panel padding="large" aria-labelledby="account-notifications">
            <h2 id="account-notifications" className={styles.sectionTitle}>{t('header.notifications')}</h2>
            <p className={styles.text}>{t('account.notifications_text')} <a href="/notifications" className={styles.link}>{t('account.open_notifications')}</a></p>
          </Panel>

          {/* #14–#16 Delete my account (BR-005, SR-233, SR-234): DELETE typed exactly, then the dialog */}
          <Panel padding="large" className={styles.danger} aria-labelledby="account-delete">
            <h2 id="account-delete" className={styles.sectionTitle}>{t('account.delete.title')}</h2>
            <div className={styles.deleteForm}>
              <p className={styles.text}>{t('account.delete.text')}</p>
              <TextField id="confirm-delete" autoComplete="off" label={t('account.delete.confirm_label')}
                value={confirm} onChange={e => setConfirm(e.target.value)} error={deleteFailed ? t('account.delete.failed') : null} />
              <div className={styles.actions}>
                <Button variant="outline" className={styles.dangerButton} disabled={confirm !== 'DELETE' || deleting}
                  onClick={() => setConfirmOpen(true)}>
                  {t('account.delete.button')}
                </Button>
              </div>
            </div>
          </Panel>
        </fieldset>
      </div>

      <Dialog
        open={confirmOpen} tone="danger" busy={deleting}
        title={t('account.delete.title')} cancelLabel={t('ui.cancel')} confirmLabel={t('account.delete.button')}
        onClose={() => setConfirmOpen(false)} onConfirm={() => { if (confirm === 'DELETE') deleteAccount(); }}
      >
        <p>{t('account.delete.text')}</p>
      </Dialog>
    </AuthFrame>
  );
}
