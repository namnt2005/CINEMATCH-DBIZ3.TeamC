'use client';
// SC-07 Reset password, in the order of docs/screens/screen-spec-SC-07.md: frame → title and account email →
// password fields → button and note → error state (expired-link panel) → success state.
// The new password goes to Supabase Auth only (SR-221, BR-004).
// Look: Light v4 tokens and app/components/ui/ (frames 61:3110, 61:4199; states Password too short,
// Passwords do not match, Saving, Success, Link expired).
import { useEffect, useRef, useState } from 'react';
import { useLocale, useT } from '../../lib/i18n/client.js';
import { checkPassword } from '../../lib/auth/signup-input.js';
import AuthFrame from '../components/auth/frame.js';
import { PasswordHint, postJson } from '../components/auth/fields.js';
import Panel from '../components/ui/panel.js';
import TextField from '../components/ui/text-field.js';
import Button from '../components/ui/button.js';
import Notice from '../components/ui/notice.js';
import Icon from '../components/ui/icons.js';
import styles from '../components/auth/auth.module.css';

// SC-10 (project dashboard) is not built yet: /locations stands in, as after sign-in (Open question 2)
const AFTER_RESET = '/locations';

function ExpiredPanel({ email }) {
  const t = useT();
  return (
    <Panel padding="large" elevated>
      <div className={styles.stack}>
        <Notice tone="danger" title={t('reset.expired.title')} />
        <p className={styles.text}>{t('reset.expired.text')}</p>
        <Button variant="secondary" fullWidth href={email ? `/forgot-password?email=${encodeURIComponent(email)}` : '/forgot-password'}>
          {t('reset.expired.button')}
        </Button>
      </div>
    </Panel>
  );
}

export default function ResetForm({ email, expired: expiredAtLoad }) {
  const t = useT();
  const locale = useLocale();
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [expired, setExpired] = useState(expiredAtLoad);
  const [failure, setFailure] = useState(null);
  const [done, setDone] = useState(false);

  // Switching the language clears the typed passwords (SC-07 interaction 4)
  const firstLocale = useRef(locale);
  useEffect(() => {
    if (locale !== firstLocale.current) { setPassword(''); setRepeat(''); }
  }, [locale]);

  useEffect(() => {
    if (!done) return undefined;
    const timer = setTimeout(() => window.location.assign(AFTER_RESET), 3000);
    return () => clearTimeout(timer);
  }, [done]);

  const passwordError = password ? checkPassword(password) : null;
  const matches = repeat.length > 0 && repeat === password;
  const ready = !checkPassword(password) && matches;

  async function submit(event) {
    event.preventDefault();
    if (!ready) return;
    setSubmitting(true);
    setFailure(null);
    const { status, json } = await postJson('/api/auth/reset-password', { new_password: password });
    setSubmitting(false);
    if (status === 200) { setDone(true); return; }
    setPassword('');
    setRepeat('');
    if (status === 410) setExpired(true);
    else if (json.fields?.new_password) setFailure(json.fields.new_password);
    else setFailure(`auth.error.${json.error === 'ACCOUNT_DEACTIVATED' ? 'ACCOUNT_DEACTIVATED' : 'UNAVAILABLE'}`);
  }

  let content;
  if (expired) {
    content = <ExpiredPanel email={email} />;
  } else if (done) {
    content = (
      <Panel padding="large" elevated role="status">
        <div className={styles.stack}>
          <h1 className={styles.screenTitle}>{t('reset.success.title')}</h1>
          <p className={styles.muted}>{t('reset.success.text')}</p>
          <Button fullWidth href={AFTER_RESET}>{t('reset.continue')}</Button>
        </div>
      </Panel>
    );
  } else {
    content = (
      <Panel padding="large" elevated>
        <div className={styles.stackLarge}>
          {/* Row 2: title and the account email */}
          <div>
            <h1 className={styles.screenTitle}>{t('reset.title')}</h1>
            {email ? <p className={styles.muted}>{t('reset.for_account')} <strong>{email}</strong></p> : null}
          </div>
          <form onSubmit={submit} noValidate className={styles.stack}>
            <fieldset disabled={submitting} className={styles.fieldset}>
              {/* Rows 3–4 */}
              <TextField id="new_password" name="new_password" type="password" autoComplete="new-password" label={t('reset.new_password')}
                value={password} onChange={e => setPassword(e.target.value)}
                error={passwordError ? t(passwordError) : null} hint={<PasswordHint password={password} />} />
              <TextField id="repeat_password" name="repeat_password" type="password" autoComplete="new-password" label={t('reset.repeat')}
                value={repeat} onChange={e => setRepeat(e.target.value)}
                error={repeat && !matches ? t('reset.mismatch') : null}
                hint={matches ? <span className={styles.matches}><Icon name="check" size="small" />{t('reset.matches')}</span> : null} />
              {/* Row 5: disabled until rows 3–4 are valid; Saving state while saving */}
              <Button type="submit" fullWidth disabled={!ready || submitting} busy={submitting}>
                {submitting ? t('reset.submitting') : t('reset.submit')}
              </Button>
            </fieldset>
            {/* Row 6 */}
            <p className={styles.small}>{t('reset.signout_note')}</p>
            {failure ? <Notice tone="danger">{t(failure)}</Notice> : null}
          </form>
        </div>
      </Panel>
    );
  }

  return (
    <AuthFrame>
      <div className={styles.narrow}>{content}</div>
    </AuthFrame>
  );
}
