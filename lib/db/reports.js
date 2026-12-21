// M10 quarterly report (FR-006, FR-007, BR-004), node:sqlite or Supabase (specs/010-m10-backoffice T086).
import { isSupabase } from './source.js';
import * as sqlite from './sqlite/reports.js';

const supabase = () => import('./supabase/reports.js');
const pick = async () => (isSupabase() ? supabase() : sqlite);

export const findReport = async (...a) => (await pick()).findReport(...a);
export const getReport = async (...a) => (await pick()).getReport(...a);
export const createReport = async (...a) => (await pick()).createReport(...a);
export const saveReport = async (...a) => (await pick()).saveReport(...a);
export const draftReport = async (...a) => (await pick()).draftReport(...a);
export const markReread = async (...a) => (await pick()).markReread(...a);
export const exportReport = async (...a) => (await pick()).exportReport(...a);
