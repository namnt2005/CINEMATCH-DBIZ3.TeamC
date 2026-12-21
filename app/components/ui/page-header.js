// Page header: eyebrow (teal, as on SC-01), title (serif page title), lead, actions.
import styles from './page-header.module.css';
import { cx } from './cx.js';

/** @param {{ eyebrow?: string, title: string, lead?: React.ReactNode, actions?: React.ReactNode, headingLevel?: 1|2, className?: string }} props */
export default function PageHeader({ eyebrow, title, lead, actions, headingLevel = 1, className }) {
  const Heading = `h${headingLevel}`;
  return (
    <header className={cx(styles.header, className)}>
      <div className={styles.text}>
        {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
        <Heading className={styles.title}>{title}</Heading>
        {lead ? <div className={styles.lead}>{lead}</div> : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  );
}
