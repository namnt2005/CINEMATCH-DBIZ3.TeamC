'use client';
// SC-42 / SC-43 row 4: the same version in the other language, re-rendered in place (scroll kept).
// Look: Light v4, ui/language-switch with the language names in full.
import { useRouter } from 'next/navigation';
import { useLocale, useSignedIn, useT, setLocale } from '../../../lib/i18n/client.js';
import LanguageSwitch from '../ui/language-switch.js';

export default function LanguageChips() {
  const locale = useLocale();
  const signedIn = useSignedIn();
  const router = useRouter();
  const t = useT();
  return (
    <LanguageSwitch locale={locale} label={t('frame.language')} onChange={(value) => setLocale(value, router, { signedIn })}
      options={['vi', 'en'].map(value => ({ value, label: t(`legal.language.${value}`) }))} />
  );
}
