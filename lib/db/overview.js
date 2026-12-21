// SC-34 overview, node:sqlite or Supabase (specs/010-m10-backoffice T098). SR-371, SR-372, FR-004, OQ 4, OQ 11.
import { isSupabase } from './source.js';
import * as sqlite from './sqlite/overview.js';

const supabase = () => import('./supabase/overview.js');

export async function getOverview(...args) {
  return isSupabase() ? (await supabase()).getOverview(...args) : sqlite.getOverview(...args);
}
