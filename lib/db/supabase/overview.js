// Supabase sources of the SC-34 overview (specs/010-m10-backoffice T098, research R10). SR-372: each tile counts from
// the owning module's own status field. The counts are read by the System actor after the role check of
// composeOverview (the tiles carry counts and one name, no record content); the demand index, the report status
// and the latest actions use the same functions as SC-39, SC-40 and SC-41.
import { systemDb, rows } from './util.js';
import { composeOverview } from '../../overview/compose.js';
import { getDemand } from './demand.js';
import { findReport } from './reports.js';
import { searchAudit } from './audit-log.js';

async function orgName(db, id) {
  if (!id) return null;
  const found = rows(await db.from('organisation').select('org_name').eq('org_id', id).limit(1)) || [];
  return found[0]?.org_name ?? null;
}

async function moderation() {
  const db = await systemDb();
  const list = rows(await db.from('moderation_item').select('submitted_at, content_type, organisation_id, location_image_id')
    .eq('content_status', 'pending').order('submitted_at', { ascending: true }));
  const first = list[0];
  const name = first ? (await orgName(db, first.organisation_id)) || String(first.location_image_id || '').split('/').pop() : null;
  return { count: list.length, oldest: first?.submitted_at ?? null, detail: first ? { type: first.content_type, name } : null };
}

async function verification() {
  const db = await systemDb();
  const list = rows(await db.from('verification_request').select('submitted_at, org_id')
    .eq('status', 'pending').order('submitted_at', { ascending: true }));
  return { count: list.length, oldest: list[0]?.submitted_at ?? null, detail: list[0] ? { name: await orgName(db, list[0].org_id) } : null };
}

async function locations() {
  const db = await systemDb();
  const list = rows(await db.from('location').select('name_en, name_vi').eq('intake_status', 'awaiting_contact').order('name_en'));
  return { count: list.length, detail: list[0] ? { name_en: list[0].name_en, name_vi: list[0].name_vi } : null };
}

async function legalRules() {
  const db = await systemDb();
  const list = rows(await db.from('legal_rule').select('rule_code').eq('status', 'draft').order('rule_code'));
  return { count: list.length, detail: { codes: list.map(r => r.rule_code) } };
}

export async function getOverview(session, { today } = {}) {
  return composeOverview(session, {
    moderation, verification, locations, legal_rules: legalRules,
    demand: (period) => getDemand(session, { granularity: 'quarter', start: period.start }),
    report: (period) => findReport(session, { start: period.start }),
    latest: async () => (await searchAudit(session, {})).entries
  }, { today });
}
