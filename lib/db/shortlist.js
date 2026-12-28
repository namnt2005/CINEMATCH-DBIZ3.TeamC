// Project shortlist (specs/011-m3-compare data-model §4, research R6; FR-018). node:sqlite or Supabase (lib/db/source.js).
import { isSupabase } from './source.js';
import * as sqlite from './sqlite/shortlist.js';

export { ShortlistError } from './shortlist-shape.js';

const supabase = () => import('./supabase/shortlist.js');
const call = (name) => async (...args) => (isSupabase() ? (await supabase())[name](...args) : sqlite[name](...args));

/** Sets a published location as primary or backup of a project (owner / edit only). */
export const setShortlist = call('setShortlist');
/** The project's shortlist rows for a member: { entries, permission }. */
export const listShortlist = call('listShortlist');
