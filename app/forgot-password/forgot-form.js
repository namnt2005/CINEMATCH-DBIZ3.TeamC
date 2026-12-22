'use client';
// SC-06 Forgot password, in the order of docs/screens/screen-spec-SC-06.md: frame → title → email field →
// button and link → error state → success state. Same answer whether or not the account exists (SR-211).
// Look: Light v4 tokens and app/components/ui/ (frames 61:3077, 61:4105; states Sending, Sent, Retry).
import { useState } from 'react';
import { useT } from '../../lib/i18n/client.js';
import { checkEmail } from '../../lib/auth/signup-input.js';
import AuthFrame from '../components/auth/frame.js';
import { ResendButton, postJson } from '../components/auth/fields.js';
import Panel from '../components/ui/panel.js';
import TextField from '../components/ui/text-field.js';
import Button from '../components/ui/button.js';
import Notice from '../components/ui/notice.js';
import styles from '../components/auth/auth.module.css';

export default function ForgotForm({ initialEmail }) {
  const t = useT();
  const [email, setEmail] = useState(initialEmail || '');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sentTo, setSentTo] = useState(null);
  const { email: clean, error } = checkEmail(email);

  const send = () => postJson('/api/auth/forgot-password', { email: clean });

  async function submit(event) {
    event.preventDefault();
    setTouched(true);
    if (error) return;
    setSubmitting(true);
    setFailed(false);
    const { status } = await send();
    setSubmitting(false);
    if (status === 200) setSentTo(clean);
    else setFailed(true);
  }

  return (
    <AuthFrame>
      <div className={styles.split}>
        <Panel padding="large" elevated>
          <div className={styles.stackLarge}>
            {/* Row 2: title and explanation */}
            <div>
              <h1 className={styles.screenTitle}>{t('forgot.title')}</h1>
              <p className={styles.muted}>{t('forgot.lead')}</p>
            </div>
            {sentTo ? (
              // Success state: the form is replaced by the neutral confirmation (SR-211), Resend locked 60 s (SR-214)
              <div className={styles.stack}>
                <Notice tone="success">{t('forgot.success', { email: sentTo })}</Notice>
                <ResendButton onResend={send} />
                <p className={styles.text}><a href="/login" className={styles.link}>{t('forgot.back')}</a></p>
              </div>
            ) : (
              <form onSubmit={submit} noValidate className={styles.stack}>
                <fieldset disabled={submitting} className={styles.fieldset}>
                  {/* Row 3: work email */}
                  <TextField id="email" name="email" type="email" autoComplete="email" maxLength={254} label={t('signup.email')}
                    value={email} onChange={e => setEmail(e.target.value)} onBlur={() => setTouched(true)}
                    error={touched && error ? t(error) : null} />
                  {/* Row 4: disabled while the email is empty or invalid; Sending state while sending */}
                  <Button type="submit" fullWidth disabled={Boolean(error) || submitting} busy={submitting}>
                    {submitting ? t('forgot.submitting') : t('forgot.submit')}
                  </Button>
                </fieldset>
                {/* Retry state: the email could not be sent; the button can be pressed again */}
                {failed ? <Notice tone="danger">{t('forgot.error.send')}</Notice> : null}
                {/* Row 5 */}
                <p className={styles.muted}>
                  {t('forgot.remembered')} <a href="/login" className={styles.link}>{t('forgot.back')}</a>
                </p>
              </form>
            )}
          </div>
        </Panel>

        <aside className={styles.aside}>
          {/* Row 6: what happens next */}
          <Panel tone="sage">
            <h2 className={styles.panelTitle}>{t('forgot.next.title')}</h2>
            <ol className={styles.steps}>
              <li>{t('forgot.next.step1')}</li>
              <li>{t('forgot.next.step2')}</li>
              <li>{t('forgot.next.step3')}</li>
            </ol>
            <p className={styles.small}>{t('forgot.next.note')}</p>
          </Panel>
          {/* Row 7: help when the email is lost */}
          <Panel>
            <h2 className={styles.panelTitle}>{t('forgot.help.title')}</h2>
            <p className={styles.text}>{t('forgot.help.text')}</p>
          </Panel>
        </aside>
      </div>
    </AuthFrame>
  );
}
