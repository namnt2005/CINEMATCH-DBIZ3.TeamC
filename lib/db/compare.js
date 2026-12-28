// Comparison data of SC-17 (specs/011-m3-compare data-model §1, research R4). node:sqlite or Supabase (lib/db/source.js).
import { isSupabase } from './source.js';
import * as sqlite from './sqlite/compare.js';

const supabase = () => import('./supabase/compare.js');
const call = (name) => async (...args) => (isSupabase() ? (await supabase())[name](...args) : sqlite[name](...args));

/** Published locations for these slugs, in the order given, each with province_name and its first approved photo. */
export const getCompareLocations = call('getCompareLocations');
