'use client';
// Confirmation dialog (SC-13 archive, SC-08 deactivation). A native <dialog> opened with showModal(): the page
// behind is inert, Tab stays inside, Esc closes; focus returns to the element that opened it.
import { useEffect, useId, useRef } from 'react';
import styles from './dialog.module.css';
import { cx } from './cx.js';
import Button from './button.js';

/**
 * @param {{ open: boolean, onClose: Function, onConfirm?: Function, title: string, children?: React.ReactNode,
 *           confirmLabel?: string, cancelLabel: string, tone?: 'default'|'danger', busy?: boolean, className?: string }} props
 */
export default function Dialog({ open, onClose, onConfirm, title, children, confirmLabel, cancelLabel, tone = 'default', busy = false, className }) {
  const ref = useRef(null);
  const opener = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      opener.current = document.activeElement;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleClose() {
    opener.current?.focus?.();
    if (open) onClose?.();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={cx(styles.dialog, styles[tone], className)}
      onClose={handleClose}
      onCancel={(e) => { if (busy) e.preventDefault(); }}
    >
      <h2 id={titleId} className={styles.title}>{title}</h2>
      {children ? <div className={styles.body}>{children}</div> : null}
      <div className={styles.actions}>
        <Button variant="outline" onClick={() => onClose?.()} disabled={busy}>{cancelLabel}</Button>
        {confirmLabel ? (
          <Button variant={tone === 'danger' ? 'outline' : 'primary'} className={tone === 'danger' ? styles.danger : undefined} onClick={() => onConfirm?.()} busy={busy}>
            {confirmLabel}
          </Button>
        ) : null}
      </div>
    </dialog>
  );
}
