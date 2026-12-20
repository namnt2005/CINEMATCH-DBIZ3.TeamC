'use client';
// Site footer on every page: privacy policy (SC-42) and terms of use (SC-43).
// Layout: app/components/ui/footer.js (Figma Footer 19:2083).
import { usePathname } from 'next/navigation';
import { useT } from '../../lib/i18n/client.js';
import { footerTextKey } from '../landing-content.js';
import Footer from './ui/footer.js';

export default function SiteFooter() {
  const t = useT();
  // Clarifications Q3: the landing page does not name VFDA, not even in the footer
  const pathname = usePathname() || '/';
  return (
    <Footer
      text={t(footerTextKey(pathname))}
      label={t('ui.footer_nav')}
      links={[
        { href: '/privacy', label: t('frame.privacy') },
        { href: '/terms', label: t('frame.terms') }
      ]}
    />
  );
}
