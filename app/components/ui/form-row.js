// Form row: lays fields side by side from 768 px (columns), one per line below (SC-08, SC-13, SC-21, SC-35).
import styles from './form-row.module.css';
import { cx } from './cx.js';

/** @param {{ columns?: 1|2|3, children: React.ReactNode, className?: string }} props */
export default function FormRow({ columns = 2, children, className }) {
  return <div className={cx(styles.row, styles[`c${columns}`], className)}>{children}</div>;
}
