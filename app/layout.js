import { getI18n } from '../lib/i18n/server.js';
import { I18nProvider } from '../lib/i18n/client.js';
import { headerState } from '../lib/auth/header-state.js';
import SiteHeader from './components/site-header.js';
import SiteFooter from './components/site-footer.js';
import SkipLink from './components/ui/skip-link.js';
import { Inter, Noto_Serif } from 'next/font/google';
import './styles/tokens.css';
import './globals.css';

// Light v4 fonts (docs/design/integration-plan.md §1.2): Inter 400/700 for text, Noto Serif 700 for headings.
// The Vietnamese subset carries the tone marks; swap shows the fallback font until the file arrives.
const inter = Inter({ subsets: ['latin', 'vietnamese'], weight: ['400', '700'], display: 'swap', variable: '--font-inter' });
const notoSerif = Noto_Serif({ subsets: ['latin', 'vietnamese'], weight: ['700'], display: 'swap', variable: '--font-noto-serif' });

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t('meta.title'), description: t('meta.description') };
}

/**
 * Every page gets the language of the request (cookie, else the browser's language on the first visit,
 * else Vietnamese — FR-005) and the dictionary for its client components, plus the shared header and footer.
 */
export default async function RootLayout({ children }) {
  const { locale, messages, t } = await getI18n();
  const state = await headerState();
  return (
    <html lang={locale} className={`${inter.variable} ${notoSerif.variable}`}>
      <body>
        <I18nProvider locale={locale} messages={messages} signedIn={state.signedIn}>
          <SkipLink targetId="main-content" label={t('ui.skip_to_content')} />
          <SiteHeader state={state} />
          <div id="main-content" tabIndex={-1}>{children}</div>
          <SiteFooter />
        </I18nProvider>
      </body>
    </html>
  );
}
