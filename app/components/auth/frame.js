// Page body of the SYS auth and account screens; the site header and footer come from app/layout.js.
import styles from './auth.module.css';

export default function AuthFrame({ children }) {
  return <main className={styles.frame}>{children}</main>;
}
