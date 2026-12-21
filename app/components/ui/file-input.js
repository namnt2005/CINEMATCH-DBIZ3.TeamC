'use client';
// File picker (SC-26 documents, SC-22 photos, SC-28 DOCX). It only checks type and size in the browser and hands
// the file to onSelect; the page keeps its own upload flow (ask for a URL → PUT → record).
import { useId, useState } from 'react';
import styles from './field.module.css';
import own from './file-input.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';
import { FieldMessages } from './field-parts.js';

/**
 * @param {{ label: string, buttonLabel: string, name?: string, accept?: string, maxBytes?: number,
 *           onSelect?: (file: File) => void, hint?: string, error?: string, tooLargeMessage?: string,
 *           wrongTypeMessage?: string, noFileLabel?: string, disabled?: boolean, className?: string }} props
 */
export default function FileInput({ label, buttonLabel, name, accept, maxBytes, onSelect, hint, error, tooLargeMessage, wrongTypeMessage, noFileLabel, disabled = false, className }) {
  const autoId = useId();
  const fieldId = `file-${autoId}`;
  const [fileName, setFileName] = useState('');
  const [ownError, setOwnError] = useState('');
  const shownError = error || ownError;

  function accepted(file) {
    if (!accept) return true;
    const types = accept.split(',').map((t) => t.trim().toLowerCase());
    const lower = file.name.toLowerCase();
    return types.some((t) => (t.startsWith('.') ? lower.endsWith(t) : t.endsWith('/*') ? file.type.startsWith(t.slice(0, -1)) : file.type === t));
  }

  function handle(event) {
    const file = event.target.files?.[0];
    setOwnError('');
    if (!file) { setFileName(''); return; }
    if (!accepted(file)) { setOwnError(wrongTypeMessage || ''); event.target.value = ''; setFileName(''); return; }
    if (maxBytes && file.size > maxBytes) { setOwnError(tooLargeMessage || ''); event.target.value = ''; setFileName(''); return; }
    setFileName(file.name);
    onSelect?.(file);
  }

  const described = [hint && `${fieldId}-hint`, shownError && `${fieldId}-error`, `${fieldId}-name`].filter(Boolean).join(' ');
  return (
    <div className={cx(styles.field, className)}>
      <span className={styles.label} id={`${fieldId}-label`}>{label}</span>
      <div className={cx(own.picker, shownError && own.invalid, disabled && own.disabled)}>
        <input
          id={fieldId}
          type="file"
          name={name}
          accept={accept}
          disabled={disabled}
          onChange={handle}
          aria-labelledby={`${fieldId}-label ${fieldId}-button`}
          aria-describedby={described}
          aria-invalid={shownError ? true : undefined}
          className={own.input}
        />
        <label htmlFor={fieldId} id={`${fieldId}-button`} className={own.button}>
          <Icon name="photo" size="small" />
          {buttonLabel}
        </label>
        <span id={`${fieldId}-name`} className={own.name}>{fileName || noFileLabel}</span>
      </div>
      <FieldMessages id={fieldId} hint={hint} error={shownError} />
    </div>
  );
}
