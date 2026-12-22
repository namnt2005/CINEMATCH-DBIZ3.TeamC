'use client';
// SC-04 Sign up and SC-05 Log in: one layout, the tab chosen by the route (/signup, /login).
// Built in the order of docs/screens/screen-spec-SC-04.md: frame → title → fields → buttons and links
// → error state → success state. Passwords go to the API and on to Supabase Auth only (SR-021, BR-004).
// Look: Light v4 (docs/design/figma/SC-04-1440.png, SC-04-390.png, SC-05-1440.png), tokens and app/components/ui/.
import { useMemo, useState } from 'react';
import { useLocale, useT } from '../../../lib/i18n/client.js';
import { validateSignUpInput, checkEmail, CREW_ROLES } from '../../../lib/auth/signup-input.js';
import Panel from '../ui/panel.js';
import Tabs from '../ui/tabs.js';
import TextField from '../ui/text-field.js';
import Select from '../ui/select.js';
import Checkbox from '../ui/checkbox.js';
import Button from '../ui/button.js';
import Notice from '../ui/notice.js';
import FormRow from '../ui/form-row.js';
import AuthFrame from './frame.js';
import { useCountryOptions, PasswordHint, ResendButton, postJson } from './fields.js';
import styles from './auth.module.css';

const withNext = (path, next) => (next ? `${path}?next=${encodeURIComponent(next)}` : path);

// ---- Hero (row 1) and the three account values ------------------------------------------------------------
function Hero() {
  const t = useT();
  return (
    <header className={styles.hero}>
      <p className={styles.eyebrow}>{t('auth.eyebrow')}</p>
      <h1 className={styles.title}>{t('auth.value.title')}</h1>
      <p className={styles.lead}>{t('auth.value.lead')}</p>
    </header>
  );
}

function ValuePoints() {
  const t = useT();
  return (
    <ol className={styles.points} aria-label={t('auth.value.title')}>
      {['contacts', 'collab', 'timeline'].map((item, i) => (
        <li key={item} className={styles.point}>
          <span className={styles.pointNumber} aria-hidden="true">{i + 1}</span>
          <div>
            <p className={styles.pointTitle}>{t(`auth.value.${item}.title`)}</p>
            <p className={styles.pointText}>{t(`auth.value.${item}.text`)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

// ---- Create account form (rows 3–13) ---------------------------------------------------------------------
const EMPTY_FORM = { full_name: '', email: '', password: '', org_name: '', country: '', crew_role: '', website: '', terms_accepted: false };

function SignUpForm({ next }) {
  const t = useT();
  const locale = useLocale();
  const [form, setForm] = useState(EMPTY_FORM);
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [failure, setFailure] = useState(null);
  const [sentTo, setSentTo] = useState(null);

  const check = useMemo(() => validateSignUpInput({ ...form, locale }), [form, locale]);
  const countries = useCountryOptions(locale);

  const set = (name) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm(f => ({ ...f, [name]: value }));
    setServerErrors(e => ({ ...e, [name]: undefined }));
  };
  const blur = (name) => () => setTouched(s => ({ ...s, [name]: true }));
  const errorOf = (name) => {
    if (serverErrors[name]) return serverErrors[name];
    return touched[name] && check.errors[name] ? t(check.errors[name]) : null;
  };

  async function submit(event) {
    event.preventDefault();
    if (!check.ok) {
      setTouched(Object.fromEntries(Object.keys(EMPTY_FORM).map(k => [k, true])));
      return;
    }
    setSubmitting(true);
    setFailure(null);
    const { status, json } = await postJson('/api/auth/sign-up', { ...form, locale, next });
    setSubmitting(false);
    if (status === 201) {
      setSentTo(check.value.email);
      return;
    }
    // Entered data is kept, except the password (SC-04 Error state)
    setForm(f => ({ ...f, password: '' }));
    if (json.error === 'EMAIL_TAKEN') {
      setServerErrors({ email: 'EMAIL_TAKEN' });
    } else if (json.error === 'VALIDATION_ERROR' && json.fields) {
      setServerErrors(Object.fromEntries(Object.entries(json.fields).map(([k, v]) => [k, t(v)])));
    } else {
      setFailure(json.error === 'AUTH_UNAVAILABLE' ? 'AUTH_UNAVAILABLE' : 'UNAVAILABLE');
    }
  }

  // ---- Success state: Check your inbox --------------------------------------------------------------------
  if (sentTo) {
    return (
      <div role="status" className={styles.stack}>
        <h2 className={styles.panelTitle}>{t('signup.success.title')}</h2>
        <p className={styles.text}>{t('signup.success.text', { email: sentTo })}</p>
        <ResendButton onResend={() => postJson('/api/auth/resend-verification', { email: sentTo })} />
      </div>
    );
  }

  const emailError = errorOf('email');
  const emailMessage = emailError === 'EMAIL_TAKEN'
    ? <>{t('signup.email_taken')} — <a href={withNext('/login', next)} className={styles.link}>{t('signup.email_taken_link')}</a></>
    : emailError;
  const termsError = errorOf('terms_accepted');
  return (
    <form onSubmit={submit} noValidate className={styles.stack}>
      <fieldset disabled={submitting} className={styles.fieldset}>
        <FormRow>
          <TextField id="full_name" name="full_name" label={t('signup.full_name')} autoComplete="name" maxLength={120}
            value={form.full_name} onChange={set('full_name')} onBlur={blur('full_name')} error={errorOf('full_name')} />
          <TextField id="email" name="email" type="email" label={t('signup.email')} autoComplete="email" maxLength={254}
            value={form.email} onChange={set('email')} onBlur={blur('email')} error={emailMessage} />
        </FormRow>
        <TextField id="password" name="password" type="password" label={t('signup.password')} autoComplete="new-password"
          value={form.password} onChange={set('password')} onBlur={blur('password')} error={errorOf('password')}
          hint={<PasswordHint password={form.password} />} />
        <FormRow>
          <TextField id="org_name" name="org_name" label={t('signup.org_name')} autoComplete="organization" maxLength={200}
            value={form.org_name} onChange={set('org_name')} onBlur={blur('org_name')} error={errorOf('org_name')} />
          <Select id="country" name="country" label={t('signup.country')} autoComplete="country" placeholder={t('signup.country_placeholder')}
            options={countries} value={form.country} onChange={set('country')} onBlur={blur('country')} error={errorOf('country')} />
        </FormRow>
        <FormRow>
          <Select id="crew_role" name="crew_role" label={t('signup.crew_role')} placeholder={t('signup.crew_role_placeholder')}
            options={CREW_ROLES.map(r => ({ value: r, label: t(`signup.crew_role.${r}`) }))}
            value={form.crew_role} onChange={set('crew_role')} onBlur={blur('crew_role')} error={errorOf('crew_role')} />
          <TextField id="website" name="website" type="url" autoComplete="url" maxLength={300} placeholder="https://"
            label={<>{t('signup.website')}<span className={styles.optional}>{t('signup.optional')}</span></>}
            value={form.website} onChange={set('website')} onBlur={blur('website')} error={errorOf('website')} />
        </FormRow>
        <Checkbox
          id="terms_accepted" name="terms_accepted" checked={form.terms_accepted} onChange={set('terms_accepted')} error={termsError}
          label={(
            <>
              {t('signup.terms_before')}
              <a href="/terms" target="_blank" rel="noopener" className={styles.link}>{t('signup.terms_link')}</a>
              {t('signup.terms_and')}
              <a href="/privacy" target="_blank" rel="noopener" className={styles.link}>{t('signup.privacy_link')}</a>
              {t('signup.terms_after')}
            </>
          )}
        />
        {/* Row 11: disabled while any required field is invalid; Loading state while sending */}
        <Button type="submit" fullWidth disabled={!check.ok || submitting} busy={submitting}>
          {submitting ? t('signup.submitting') : t('signup.submit')}
        </Button>
      </fieldset>

      {failure ? <Notice tone="danger">{t(`auth.error.${failure}`)}</Notice> : null}

      <p className={styles.text}>
        {t('signup.have_account')} <a href={withNext('/login', next)} className={styles.link}>{t('auth.tab.login')}</a>
      </p>
      <p className={styles.divider}>
        <strong>{t('signup.supplier_title')}</strong> {t('signup.supplier_text')}
      </p>
    </form>
  );
}

// ---- Log in form (SC-05) -----------------------------------------------------------------------------------
function LinkExpiredBanner() {
  const t = useT();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const valid = !checkEmail(email).error;
  return (
    <Notice tone="danger" title={t('login.link_expired.title')}>
      <div className={styles.stack}>
        <p className={styles.text}>{t('login.link_expired.text')}</p>
        {sent ? (
          <ResendButton onResend={() => postJson('/api/auth/resend-verification', { email })} />
        ) : (
          <div className={styles.inline}>
            <TextField id="expired-email" type="email" autoComplete="email" label={t('login.email')}
              value={email} onChange={e => setEmail(e.target.value)} />
            <Button variant="outline" disabled={!valid}
              onClick={async () => { await postJson('/api/auth/resend-verification', { email }); setSent(true); }}>
              {t('login.resend_email')}
            </Button>
          </div>
        )}
      </div>
    </Notice>
  );
}

function LogInForm({ next, linkExpired }) {
  const t = useT();
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState(null);
  const emailCheck = checkEmail(email).error;
  const ready = !emailCheck && password.length > 0;

  async function submit(event) {
    event.preventDefault();
    if (!ready) return;
    setSubmitting(true);
    setFailure(null);
    const { status, json } = await postJson('/api/auth/sign-in', { email, password, next });
    if (status === 200 && json.redirect) {
      // A full load, so the server components read the new session cookies
      window.location.assign(json.redirect);
      return;
    }
    setSubmitting(false);
    setPassword('');
    setFailure(['INVALID_CREDENTIALS', 'ACCOUNT_DEACTIVATED', 'EMAIL_NOT_VERIFIED', 'AUTH_UNAVAILABLE'].includes(json.error) ? json.error : 'UNAVAILABLE');
  }

  return (
    <form onSubmit={submit} noValidate className={styles.stack}>
      {linkExpired ? <LinkExpiredBanner /> : null}
      <fieldset disabled={submitting} className={styles.fieldset}>
        {/* Email format error: shown once the field is left with an invalid address */}
        <TextField id="login-email" name="email" type="email" autoComplete="email" label={t('login.email')}
          value={email} onChange={e => setEmail(e.target.value)} onBlur={() => setEmailTouched(true)}
          error={emailTouched && email && emailCheck ? t(emailCheck) : null} />
        <TextField id="login-password" name="password" type="password" autoComplete="current-password" label={t('login.password')}
          value={password} onChange={e => setPassword(e.target.value)} />
        <p className={styles.text}><a href="/forgot-password" className={styles.link}>{t('login.forgot')}</a></p>
        <Button type="submit" fullWidth disabled={!ready || submitting} busy={submitting}>
          {submitting ? t('login.submitting') : t('login.submit')}
        </Button>
      </fieldset>

      {/* Error state: one message for a wrong password and an unknown email (SC-04) */}
      {failure ? (
        <Notice tone="danger">
          <div className={styles.stack}>
            <p className={styles.text}>{t(`auth.error.${failure}`)}</p>
            {failure === 'EMAIL_NOT_VERIFIED' ? (
              <ResendButton startLocked={false} onResend={() => postJson('/api/auth/resend-verification', { email })} />
            ) : null}
          </div>
        </Notice>
      ) : null}

      <p className={styles.text}>
        {t('login.no_account')} <a href={withNext('/signup', next)} className={styles.link}>{t('auth.tab.signup')}</a>
      </p>
    </form>
  );
}

export default function AuthScreen({ tab, next, linkExpired }) {
  const t = useT();
  // Row 2: the tabs are links, so the URL is /signup or /login and next= is kept
  const tabs = [
    { id: 'signup', label: t('auth.tab.signup'), href: withNext('/signup', next) },
    { id: 'login', label: t('auth.tab.login'), href: withNext('/login', next) }
  ];
  return (
    <AuthFrame>
      <Hero />
      <div className={styles.layout}>
        <div className={styles.formColumn}>
          <Panel padding="large" elevated>
            <Tabs items={tabs} value={tab} label={t('auth.tabs')} className={styles.tabs} />
            {tab === 'signup' ? <SignUpForm next={next} /> : <LogInForm next={next} linkExpired={linkExpired} />}
          </Panel>
        </div>
        <div className={styles.pointsColumn}>
          <ValuePoints />
        </div>
      </div>
    </AuthFrame>
  );
}
