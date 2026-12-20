// Skip link: the first stop of the Tab key jumps past the header to the page content (keyboard access).
import styles from './skip-link.module.css';

export default function SkipLink({ targetId, label }) {
  return <a href={`#${targetId}`} className={styles.skip}>{label}</a>;
}
