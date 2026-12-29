'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useT } from '../../../lib/i18n/client.js';
import Icon from '../../components/ui/icons.js';
import { photoCredit } from '../labels.js';
import styles from './detail.module.css';

/**
 * One approved photo with its source and usage right (SC-16 #3, FR-003); the usage right is the small line
 * "Ảnh: <usage_right>" (live fix 4, the attribution CC BY / CC BY-SA require).
 * When the file cannot be loaded, the "No approved photo yet" frame is shown instead; the caption stays.
 * Look: Light v4 tokens.
 */
export default function LocationPhoto({ image, alt }) {
  const imgRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const t = useT();

  // The server-rendered <img> may fail before React attaches onError
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);

  return (
    <figure className={styles.photo}>
      {failed ? (
        <div className={styles.missing}><Icon name="photo" /><span>{t('detail.photo.missing')}</span></div>
      ) : (
        <img ref={imgRef} src={image.image_url} alt={alt} onError={() => setFailed(true)} className={styles.img} />
      )}
      <figcaption className={styles.caption}>
        <span className={styles.credit}>{photoCredit(t, image.usage_right)}</span>
        <span><strong>{t('detail.photo.source')}</strong> {image.image_source}</span>
      </figcaption>
    </figure>
  );
}
