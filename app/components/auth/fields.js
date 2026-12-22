'use client';
// Form parts shared by SC-04, SC-06, SC-07: password length meter and the Resend button locked for 60 seconds
// (SR-214). Fields themselves are app/components/ui/text-field.js, select.js and checkbox.js.
import { useEffect, useState } from 'react';
import { useT } from '../../../lib/i18n/client.js';
import { PASSWORD_MIN, PASSWORD_MAX } from '../../../lib/auth/signup-input.js';
import { COUNTRY_CODES } from '../../../lib/auth/countries.js';
import Button from '../ui/button.js';
import Icon from '../ui/icons.js';
import styles from './auth.module.css';

/**
 * Country choices named in the page language and sorted by name. Built after mount: the region names of
 * Intl.DisplayNames differ between Node and the browser, so building them during the server render made the
 * hydration fail (the server sent one list, the browser built another).
 */
export function useCountryOptions(locale) {
  const [options, setOptions] = useState([]);
  useEffect(() => {
    let names;
    try { names = new Intl.DisplayNames([locale], { type: 'region' }); } catch { names = null; }
    setOptions(COUNTRY_CODES.map(code => ({ value: code, label: names?.of(code) || code }))
      .sort((a, b) => a.label.localeCompare(b.label, locale)));
  }, [locale]);
  return options;
}

/** Length-based meter: Supabase Auth enforces the rules; this only guides the user (SC-04 row 5, SC-07 row 3). */
export function passwordStrength(password) {
  if (!password || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) return 'weak';
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(re => re.test(password)).length;
  return password.length >= 14 || kinds >= 3 ? 'strong' : 'fair';
}

export function PasswordHint({ password }) {
  const t = useT();
  if (!password) return t('auth.password.hint');
  const strength = passwordStrength(password);
  return (
    <>
      {t('auth.password.hint')} · <span className={`${styles.strength} ${styles[strength]}`}>
        {strength === 'strong' ? <Icon name="check" size="small" /> : null}{t(`auth.password.${strength}`)}
      </span>
    </>
  );
}

export function ResendButton({ onResend, lockSeconds = 60, startLocked = true }) {
  const t = useT();
  const [left, setLeft] = useState(startLocked ? lockSeconds : 0);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    if (left <= 0) return undefined;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);
  async function resend() {
    setLeft(lockSeconds);
    await onResend();
    setSent(true);
  }
  return (
    <div className={styles.resend}>
      <Button variant="secondary" fullWidth onClick={resend} disabled={left > 0}>
        {left > 0 ? t('auth.resend_wait', { seconds: left }) : t('auth.resend')}
      </Button>
      {sent ? <p role="status" className={styles.small}>{t('auth.resent')}</p> : null}
    </div>
  );
}

export async function postJson(path, body) {
  try {
    const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: res.status, json: await res.json().catch(() => ({})) };
  } catch {
    return { status: 0, json: { error: 'UNAVAILABLE' } };
  }
}
