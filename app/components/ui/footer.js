// Footer frame — Figma "CINEMATCH / Light v4 / Footer" (19:2083), as placed in the screen frames (SC-01):
// the copyright on the left, the legal links on the right; stacked below 768 px.
import styles from './footer.module.css';
import { cx } from './cx.js';

/** @param {{ text: string, links: {href: string, label: string}[], label?: string, className?: string }} props */
export default function Footer({ text, links, label, className }) {
  return (
    <footer className={cx(styles.footer, className)}>
      <div className={styles.inner} data-frame="footer">
        <p className={styles.text}>{text}</p>
        <nav aria-label={label} className={styles.nav}>
          <ul className={styles.list}>
            {links.map((link) => (
              <li key={link.href}><a href={link.href} className={styles.link}>{link.label}</a></li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
