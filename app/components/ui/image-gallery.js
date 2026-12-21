// Image Gallery — Figma "CINEMATCH / Light v4 / Image Gallery" (19:2078): State = Empty | Single | Multiple,
// derived from the number of photos; 768/390 per 21:16979. Photos and their alt texts come from the data.
import styles from './image-gallery.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

/**
 * @param {{ photos?: {src: string, alt: string, caption?: string}[], label: string, emptyTitle: string,
 *           emptyText?: string, className?: string }} props
 */
export default function ImageGallery({ photos = [], label, emptyTitle, emptyText, className }) {
  const state = photos.length === 0 ? 'empty' : photos.length === 1 ? 'single' : 'multiple';
  if (state === 'empty') {
    return (
      <section aria-label={label} className={cx(styles.gallery, styles.empty, className)}>
        <Icon name="photo" />
        <p className={styles.emptyTitle}>{emptyTitle}</p>
        {emptyText ? <p className={styles.emptyText}>{emptyText}</p> : null}
      </section>
    );
  }
  const [first, ...rest] = photos;
  return (
    <section aria-label={label} className={cx(styles.gallery, styles[state], className)}>
      <figure className={styles.main}>
        <img src={first.src} alt={first.alt} className={styles.img} />
        {first.caption ? <figcaption className={styles.caption}>{first.caption}</figcaption> : null}
      </figure>
      {rest.length ? (
        <ul className={styles.thumbs}>
          {rest.map((p) => (
            <li key={p.src}><img src={p.src} alt={p.alt} className={styles.img} loading="lazy" /></li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
