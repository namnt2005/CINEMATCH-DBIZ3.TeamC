'use client';
// SC-16 #13 *Add to comparison* (specs/011-m3-compare R12; FR-016): puts this location in the browser basket of
// SC-17; a fifth location is refused with the same notice as SC-14 (spec edge case). Nothing is written to the
// database. Look: Light v4, app/components/ui/.
import { useEffect, useState } from 'react';
import { useT } from '../../../lib/i18n/client.js';
import { add, read, write, MAX_COMPARE } from '../../../lib/locations/basket.js';
import { compareHref } from '../compare/compare-view.js';
import Button from '../../components/ui/button.js';
import Notice from '../../components/ui/notice.js';
import styles from '../locations.module.css';

export default function AddToCompare({ slug }) {
  const t = useT();
  const [basket, setBasket] = useState([]);
  const [refused, setRefused] = useState(false);

  useEffect(() => { setBasket(read(window.sessionStorage)); }, []);

  const inBasket = basket.includes(slug);
  const onAdd = () => {
    const result = add(read(window.sessionStorage), slug);
    write(window.sessionStorage, result.slugs);
    setBasket(result.slugs);
    setRefused(result.refused === 'max');
  };

  return (
    <div className={styles.stack}>
      <div className={styles.actions}>
        {inBasket ? (
          <Button variant="outline" size="small" href={compareHref(basket)} icon="arrow">
            {t('compare.detail.view', { count: basket.length, max: MAX_COMPARE })}
          </Button>
        ) : (
          <Button variant="outline" size="small" onClick={onAdd}>{t('compare.detail.add')}</Button>
        )}
      </div>
      <div role="status">
        {refused ? <Notice tone="warning" role="none">{t('compare.tray.max')}</Notice> : null}
      </div>
    </div>
  );
}
