// Shared parts of the form fields: label with the required mark, hint, error and counter, and their ids
// for aria-describedby. No text of its own: every word arrives through props.
import styles from './field.module.css';

export function describedBy(id, { hint, error, counter }) {
  return [hint && `${id}-hint`, error && `${id}-error`, counter && `${id}-counter`].filter(Boolean).join(' ') || undefined;
}

export function FieldLabel({ htmlFor, label, required, requiredLabel }) {
  return (
    <label htmlFor={htmlFor} className={styles.label}>
      {label}
      {required && requiredLabel ? <span className={styles.required}>({requiredLabel})</span> : null}
    </label>
  );
}

export function FieldMessages({ id, hint, error, counter }) {
  return (
    <>
      {hint || counter ? (
        <div className={styles.meta}>
          {hint ? <p id={`${id}-hint`} className={styles.hint}>{hint}</p> : null}
          {counter ? <p id={`${id}-counter`} className={styles.counter} aria-live="polite">{counter}</p> : null}
        </div>
      ) : null}
      {error ? <p id={`${id}-error`} className={styles.error} role="alert">{error}</p> : null}
    </>
  );
}
