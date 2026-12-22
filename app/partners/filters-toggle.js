'use client';
// SC-19 Filters open (below 768 px): the filters fold behind a button. Without JavaScript they stay open.
import { useEffect, useId, useState } from 'react';
import Button from '../components/ui/button.js';
import { useT } from '../../lib/i18n/client.js';
import styles from './partners.module.css';

export default function FiltersToggle({ children }) {
  const t = useT();
  const id = useId();
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => setReady(true), []);
  const hidden = ready && !open;
  return (
    <>
      <div className={styles.toggle}>
        <Button variant="outline" size="small" fullWidth aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {t(open ? 'ui.filters.close' : 'ui.filters.open')}
        </Button>
      </div>
      <div id={id} className={hidden ? styles.collapsed : styles.filters}>{children}</div>
    </>
  );
}
