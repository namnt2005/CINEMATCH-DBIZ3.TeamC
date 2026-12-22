// M10 demand index (FR-003..FR-005), node:sqlite or Supabase (specs/010-m10-backoffice T065).
import { isSupabase } from './source.js';
import * as sqlite from './sqlite/demand.js';

const supabase = () => import('./supabase/demand.js');

export async function getDemand(...args) {
  return isSupabase() ? (await supabase()).getDemand(...args) : sqlite.getDemand(...args);
}
