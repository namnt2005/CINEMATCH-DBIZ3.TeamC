// M10 audit search (FR-009, SR-413), node:sqlite or Supabase (specs/010-m10-backoffice T048).
import { isSupabase } from './source.js';
import * as sqlite from './sqlite/audit-log.js';

const supabase = () => import('./supabase/audit-log.js');

export async function searchAudit(...args) {
  return isSupabase() ? (await supabase()).searchAudit(...args) : sqlite.searchAudit(...args);
}
