'use client';
// Radio group in a fieldset with its legend (SC-02 segment questions, SC-10). Arrow keys move between options
// natively because all radios share one name.
import { useId } from 'react';
import styles from './field.module.css';
import { cx } from './cx.js';

/**
 * @param {{ legend: string, name: string, options: {value: string, label: string, hint?: string, disabled?: boolean}[],
 *           value?: string, defaultValue?: string, onChange?: Function, error?: string, hint?: string,
 *           direction?: 'vertical'|'horizontal', disabled?: boolean, className?: string }} props
 */
export default function RadioGroup({ legend, name, options, value, defaultValue, onChange, error, hint, direction = 'vertical', disabled = false, className }) {
  const autoId = useId();
  const groupId = `radio-${autoId}`;
  const described = [hint && `${groupId}-hint`, error && `${groupId}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <fieldset className={cx(styles.fieldset, error && styles.fieldsetInvalid, className)} aria-describedby={described} disabled={disabled}>
      <legend className={styles.legend}>{legend}</legend>
      {hint ? <p id={`${groupId}-hint`} className={styles.hint}>{hint}</p> : null}
      <div className={cx(styles.options, direction === 'horizontal' && styles.horizontal)}>
        {options.map((o) => {
          const optionId = `${groupId}-${o.value}`;
          const controlled = value !== undefined ? { checked: value === o.value } : { defaultChecked: defaultValue === o.value };
          return (
            <label key={o.value} htmlFor={optionId} className={cx(styles.choice, (disabled || o.disabled) && styles.choiceDisabled)}>
              <input
                id={optionId}
                type="radio"
                name={name}
                value={o.value}
                disabled={o.disabled}
                onChange={onChange}
                aria-invalid={error ? true : undefined}
                {...controlled}
              />
              <span className={styles.choiceText}>
                <span>{o.label}</span>
                {o.hint ? <span className={styles.hint}>{o.hint}</span> : null}
              </span>
            </label>
          );
        })}
      </div>
      {error ? <p id={`${groupId}-error`} className={styles.error} role="alert">{error}</p> : null}
    </fieldset>
  );
}
