// VI | EN switch of the header. The page passes the current locale and what to do on a change
// (app/components/site-header.js calls setLocale, which keeps the current page).
import styles from './language-switch.module.css';
import { cx } from './cx.js';

const DEFAULT_OPTIONS = [{ value: 'vi', label: 'VI' }, { value: 'en', label: 'EN' }];

/** @param {{ locale: string, onChange: (value: string) => void, label: string, options?: {value: string, label: string}[], className?: string }} props */
export default function LanguageSwitch({ locale, onChange, label, options = DEFAULT_OPTIONS, className }) {
  return (
    <div role="group" aria-label={label} className={cx(styles.switch, className)}>
      {options.map((option, i) => (
        <span key={option.value} className={styles.item}>
          {i > 0 ? <span className={styles.divider} aria-hidden="true">|</span> : null}
          <button
            type="button"
            className={styles.option}
            aria-pressed={locale === option.value}
            lang={option.value}
            onClick={() => { if (locale !== option.value) onChange(option.value); }}
          >
            {option.label}
          </button>
        </span>
      ))}
    </div>
  );
}
