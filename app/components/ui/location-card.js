'use client';
// Location Card — Figma "CINEMATCH / Light v4 / Location Card" (19:2076): Density = Default | Selected | Compact
// (Compact 400 × 240); 768/390 per "Responsive Location Card" (21:16978). Texts Name, Province, Reason, Missing,
// Score come from the data through props; the whole card is one link to the location page.
// subtitle: the name in the other language; placeholder: the "No approved photo yet" frame when there is no
// photo; actions: buttons kept above the card link (SC-14 compare and shortlist, behind a flag for now).
// credit: the small line under the photo ("Ảnh: <usage_right>", live fix 4), shown once the photo has loaded; a photo
// that cannot load falls back to the placeholder frame and drops its credit.
import { useEffect, useRef, useState } from 'react';
import Icon from './icons.js';
import styles from './location-card.module.css';
import { cx } from './cx.js';

/**
 * @param {{ density?: 'default'|'selected'|'compact', name: string, province?: string, reasons?: string[],
 *           reasonsLabel?: string, missing?: string[], missingLabel?: string, score?: string, scoreLabel?: string,
 *           status?: React.ReactNode, image?: {src: string, alt: string}, href?: string, headingLevel?: 2|3|4,
 *           subtitle?: string, subtitleLang?: string, placeholder?: string, actions?: React.ReactNode, className?: string,
 *           credit?: string }} props
 */
export default function LocationCard({
  density = 'default', name, province, reasons = [], reasonsLabel, missing = [], missingLabel, score, scoreLabel,
  status, image, href, headingLevel = 3, subtitle, subtitleLang, placeholder, actions, className, credit
}) {
  const Heading = `h${headingLevel}`;
  const compact = density === 'compact';
  const imgRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // A server-rendered <img> may load or fail before React attaches its handlers (as SC-16 location-photo.js)
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete) (img.naturalWidth === 0 ? setFailed : setLoaded)(true);
  }, [image?.src]);
  const showImage = image && !compact && !failed;
  return (
    <article className={cx(styles.card, styles[density], className)} aria-current={density === 'selected' ? 'true' : undefined}>
      {showImage ? (
        <img ref={imgRef} className={styles.image} src={image.src} alt={image.alt} loading="lazy"
          onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />
      ) : null}
      {showImage && loaded && credit ? <p className={styles.credit}>{credit}</p> : null}
      {!showImage && placeholder && !compact ? (
        <div className={styles.placeholder}><Icon name="photo" /><span>{placeholder}</span></div>
      ) : null}
      <div className={styles.body}>
        <div className={styles.top}>
          <div className={styles.titles}>
            <Heading className={styles.name} title={name}>
              {href ? <a href={href} className={styles.link}>{name}</a> : name}
            </Heading>
            {subtitle ? <p className={styles.subtitle} lang={subtitleLang} title={subtitle}>{subtitle}</p> : null}
            {province ? <p className={styles.province}>{province}</p> : null}
          </div>
          {score ? (
            <p className={styles.score}>
              <span className={styles.scoreValue}>{score}</span>
              {scoreLabel ? <span className={styles.scoreLabel}>{scoreLabel}</span> : null}
            </p>
          ) : null}
        </div>
        {status ? <div className={styles.status}>{status}</div> : null}
        {reasons.length ? (
          <div className={styles.block}>
            {reasonsLabel ? <p className={styles.blockLabel}>{reasonsLabel}</p> : null}
            <ul className={styles.list}>
              {(compact ? reasons.slice(0, 1) : reasons).map((r) => <li key={r}>{r}</li>)}
            </ul>
          </div>
        ) : null}
        {missing.length && !compact ? (
          <div className={cx(styles.block, styles.missing)}>
            {missingLabel ? <p className={styles.blockLabel}>{missingLabel}</p> : null}
            <ul className={styles.list}>{missing.map((m) => <li key={m}>{m}</li>)}</ul>
          </div>
        ) : null}
        {actions ? <div className={styles.actions}>{actions}</div> : null}
      </div>
    </article>
  );
}
