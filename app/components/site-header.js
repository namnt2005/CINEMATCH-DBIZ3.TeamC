'use client';
// Site header on every page (T055, US-3, US-4): brand and navigation, the VI | EN switch, and either
// Log in / Sign up or the account menu with the notification badge. Every text comes from lib/i18n.
// Layout and the folded menu below 768 px: app/components/ui/header.js (Figma Header 19:2082).
import { useRouter, usePathname } from 'next/navigation';
import { useLocale, useSignedIn, useT, setLocale } from '../../lib/i18n/client.js';
import Header, { HeaderNav } from './ui/header.js';
import Logo from './ui/logo.js';
import Button from './ui/button.js';
import LanguageChoice from './ui/language-switch.js';
import styles from './site-header.module.css';

export function LanguageSwitch() {
  const locale = useLocale();
  const signedIn = useSignedIn();
  const router = useRouter();
  const t = useT();
  // setLocale writes the cookie and re-renders the current page in place (router.refresh): the page stays
  return <LanguageChoice locale={locale} label={t('frame.language')} onChange={(value) => setLocale(value, router, { signedIn })} />;
}

/** The navigation links of a visitor, by role (unchanged rules). */
function navItems(state, t) {
  const staff = ['vfda_staff', 'admin'].includes(state.role);
  const backOffice = ['vfda_staff', 'vfda_legal', 'admin'].includes(state.role);
  return [
    { href: '/locations', label: t('frame.nav.locations') },
    { href: '/locations/match', label: t('header.match') },
    { href: '/partners', label: t('partners.nav') },
    { href: '/pre-check', label: t('header.precheck') },
    { href: '/requirements', label: t('header.requirements') },
    state.signedIn && state.role !== 'partner' ? { href: '/projects', label: t('header.projects') } : null,
    state.role === 'partner' ? { href: '/partners/me', label: t('partners.header.my_organisation') } : null,
    state.role === 'partner' ? { href: '/requests', label: t('partners.header.requests') } : null,
    backOffice ? { href: '/admin', label: t('header.admin') } : null,
    staff ? { href: '/admin/notices', label: t('notices.staff.header_link') } : null,
    staff ? { href: '/admin/verification', label: t('partners.header.verification') } : null,
    staff ? { href: '/admin/partners/invite', label: t('partners.header.invite') } : null,
    ['vfda_legal', 'admin'].includes(state.role) ? { href: '/admin/legal-rules', label: t('header.legal_rules') } : null
  ].filter(Boolean);
}

export default function SiteHeader({ state }) {
  const t = useT();
  const pathname = usePathname() || '/';
  const next = encodeURIComponent(pathname);
  async function logOut() {
    await fetch('/api/auth/sign-out', { method: 'POST' }).catch(() => null);
    window.location.assign('/locations');
  }

  const actions = state.signedIn ? (
    <>
      <a
        href="/notifications"
        className={styles.link}
        aria-current={pathname === '/notifications' ? 'page' : undefined}
        aria-label={state.unread > 0 ? t('header.notifications_unread', { count: state.unread }) : t('header.notifications')}
      >
        {t('header.notifications')}
        {state.unread > 0 ? <span aria-hidden="true" className={styles.badge}>{state.unread}</span> : null}
      </a>
      <a href="/account" className={`${styles.link} ${styles.account}`} aria-current={pathname === '/account' ? 'page' : undefined}>
        {state.name || t('header.account')}
      </a>
      <Button variant="outline" size="small" onClick={logOut} className={styles.logout}>{t('header.logout')}</Button>
    </>
  ) : (
    <>
      <Button variant="text" href={`/login?next=${next}`} className={styles.login}>{t('frame.nav.login')}</Button>
      <Button variant="primary" href={`/signup?next=${next}`} className={styles.signup}>{t('frame.nav.signup')}</Button>
    </>
  );

  return (
    <Header
      closeKey={pathname}
      menuOpenLabel={t('ui.menu.open')}
      menuCloseLabel={t('ui.menu.close')}
      brand={<Logo layout="full" size="small" wordmark={t('frame.brand')} label={t('header.home')} href="/" />}
      tools={<LanguageSwitch />}
      nav={<HeaderNav label={t('header.nav')} items={navItems(state, t)} pathname={pathname} />}
      actions={actions}
    />
  );
}
