// Contact Gate — Figma "CINEMATCH / Light v4 / Contact Gate" (19:2079): Access = Guest | Member | Pending | Denied.
// The access value comes from the contact API answer (L5); member shows the contact (children).
import styles from './contact-gate.module.css';
import { cx } from './cx.js';
import Icon from './icons.js';

/**
 * @param {{ access: 'guest'|'member'|'pending'|'denied', title: string, text?: string, action?: React.ReactNode,
 *           children?: React.ReactNode, headingLevel?: 2|3|4, className?: string }} props
 */
export default function ContactGate({ access, title, text, action, children, headingLevel = 2, className }) {
  const Heading = `h${headingLevel}`;
  const locked = access !== 'member';
  return (
    <section className={cx(styles.gate, styles[access], className)} aria-live={access === 'pending' ? 'polite' : undefined}>
      <div className={styles.head}>
        {locked ? <Icon name="lock" /> : <Icon name="check" />}
        <Heading className={styles.title}>{title}</Heading>
      </div>
      {text ? <p className={styles.text}>{text}</p> : null}
      {access === 'member' && children ? <div className={styles.content}>{children}</div> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </section>
  );
}
