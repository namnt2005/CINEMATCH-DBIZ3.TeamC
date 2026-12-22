'use client';
import { useState } from 'react';
import { useT } from '../../../../lib/i18n/client.js';
import Button from '../../../components/ui/button.js';
import Notice from '../../../components/ui/notice.js';
import styles from '../../../partners/partners.module.css';

const ERRORS = { EMAIL_MISMATCH: 'invitations.accept.mismatch', INVITATION_INVALID: 'invitations.accept.expired',
  ALREADY_MEMBER_OF_PROJECT: 'invitations.accept.on_project', FORBIDDEN: 'invitations.accept.forbidden' };

/** Accepts the invitation; on success the account is a partner and goes to its organisation (SC-21). */
export default function AcceptButton({ code }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function accept() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/partner-invitations/${encodeURIComponent(code)}/accept`, { method: 'POST' }).catch(() => null);
    if (res?.ok) { window.location.assign('/partners/me'); return; }
    const out = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    setError(ERRORS[out.error] ?? 'invitations.error.failed');
  }
  return (
    <div className={styles.stackTight}>
      <div className={styles.actions}><Button onClick={accept} busy={busy}>{t('invitations.accept.button')}</Button></div>
      {error ? <Notice tone="danger" title={t(error)} /> : null}
    </div>
  );
}
