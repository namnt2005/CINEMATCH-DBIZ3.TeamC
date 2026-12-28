// The 34 provincial-level units (`province`), for the SC-10 picker and the FR-001 check.
import { isSupabase } from './source.js';
import { query } from './client.js';
import * as sqlite from './sqlite/provinces.js';

const supabase = () => import('./supabase/provinces.js');
const call = (name) => async (...args) => (isSupabase() ? (await supabase())[name](...args) : sqlite[name](...args));

export async function listProvinces() {
  if (isSupabase()) {
    const { userDb, rows } = await import('./supabase/util.js');
    const db = await userDb();
    return rows(await db.from('province').select('province_id, name').order('province_id')).map(p => ({ province_id: Number(p.province_id), name: p.name }));
  }
  return query('SELECT province_id, name FROM province ORDER BY province_id').map(p => ({ province_id: Number(p.province_id), name: p.name }));
}

/** SC-18 (specs/011-m3-compare): { redirect } for an old name, null when unknown, else the page data (index for signed-in only). */
export const getProvincePage = call('getProvincePage');
/** SC-17 row 8: the province index entries by province id, from v_province_readiness. */
export const provinceReadinessMap = call('provinceReadinessMap');
