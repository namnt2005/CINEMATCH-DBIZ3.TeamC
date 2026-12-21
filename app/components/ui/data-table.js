// Data table (SC-30, SC-35 to SC-41). Below 768 px every row becomes a card: each cell shows its column label
// (data-label), while the table semantics stay for screen readers.
import styles from './data-table.module.css';
import { cx } from './cx.js';

/**
 * @param {{ columns: {key: string, label: string, align?: 'start'|'end', render?: (row: object) => React.ReactNode}[],
 *           rows: object[], rowKey?: string, caption: string, captionHidden?: boolean, empty?: React.ReactNode,
 *           className?: string }} props
 */
export default function DataTable({ columns, rows, rowKey = 'id', caption, captionHidden = false, empty, className }) {
  if (!rows.length && empty) return empty;
  return (
    <div className={cx(styles.wrap, className)}>
      <table className={styles.table}>
        <caption className={captionHidden ? 'visually-hidden' : styles.caption}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => <th key={c.key} scope="col" className={c.align === 'end' ? styles.end : undefined}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row[rowKey] ?? i}>
              {columns.map((c, j) => {
                const Cell = j === 0 ? 'th' : 'td';
                return (
                  <Cell key={c.key} scope={j === 0 ? 'row' : undefined} data-label={c.label} className={c.align === 'end' ? styles.end : undefined}>
                    {c.render ? c.render(row) : row[c.key]}
                  </Cell>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
