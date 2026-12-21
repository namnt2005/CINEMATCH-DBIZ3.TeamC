/** Joins the class names that are set: cx('a', cond && 'b') → 'a b'. */
export const cx = (...names) => names.filter(Boolean).join(' ');
