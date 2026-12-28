// Comparison data of SC-17 (specs/011-m3-compare data-model §1, research R4). node:sqlite or Supabase (lib/db/source.js).
import { isSupabase } from './source.js';
import * as sqlite from './sqlite/compare.js';

const supabase = () => import('./supabase/compare.js');
const call = (name) => async (...args) => (isSupabase() ? (await supabase())[name](...args) : sqlite[name](...args));

/** Published locations for these slugs, in the order given, each with province_name and its first approved photo. */
export const getCompareLocations = call('getCompareLocations');
/**
 * Project mode (research R5): the project for a member { id, title, permission } and its shortlist, every row with
 * shortlist_role, unpublished ones included (BR-008). Throws ShortlistError PROJECT_NOT_FOUND for a non-member.
 */
export const getProjectShortlist = call('getProjectShortlist');
