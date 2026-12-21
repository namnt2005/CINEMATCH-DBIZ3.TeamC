// M10 moderation (FR-001, FR-002, BR-001, BR-002, D1, D4), node:sqlite or Supabase (specs/010-m10-backoffice T031).
import { isSupabase } from './source.js';
import * as sqlite from './sqlite/moderation.js';

const supabase = () => import('./supabase/moderation.js');
const call = (name) => async (...args) => (isSupabase() ? (await supabase())[name](...args) : sqlite[name](...args));

export const listQueue = call('listQueue');
export const getItem = call('getItem');
export const decide = call('decide');
