// node:sqlite sources of the SC-34 overview (specs/010-m10-backoffice T098, research R10). SR-372: each tile counts
// from the owning module's own status field — M10 moderation, M4 verification, M3 intake_status, M2 rule status.
import { query } from '../client.js';
import { composeOverview } from '../../overview/compose.js';
import { getDemand } from './demand.js';
import { findReport } from './reports.js';
import { searchAudit } from './audit-log.js';

const byTime = (a, b) => Date.parse(a) - Date.parse(b);

function moderation() {
  const rows = query(`SELECT m.submitted_at, m.content_type, m.location_image_id, o.org_name FROM moderation_item m
    LEFT JOIN organisation o ON o.org_id = m.organisation_id WHERE m.content_status = 'pending'`).sort((a, b) => byTime(a.submitted_at, b.submitted_at));
  const first = rows[0];
  return {
    count: rows.length,
    oldest: first?.submitted_at ?? null,
    detail: first ? { type: first.content_type, name: first.org_name || String(first.location_image_id || '').split('/').pop() } : null
  };
}

function verification() {
  const rows = query(`SELECT v.submitted_at, o.org_name FROM verification_request v
    LEFT JOIN organisation o ON o.org_id = v.org_id WHERE v.status = 'pending'`).sort((a, b) => byTime(a.submitted_at, b.submitted_at));
  return { count: rows.length, oldest: rows[0]?.submitted_at ?? null, detail: rows[0] ? { name: rows[0].org_name } : null };
}

function locations() {
  const rows = query(`SELECT name_en, name_vi FROM location WHERE intake_status = 'awaiting_contact' ORDER BY name_en`);
  return { count: rows.length, detail: rows[0] ? { name_en: rows[0].name_en, name_vi: rows[0].name_vi } : null };
}

function legalRules() {
  const rows = query(`SELECT rule_code FROM legal_rule WHERE status = 'draft' ORDER BY rule_code`);
  return { count: rows.length, detail: { codes: rows.map(r => r.rule_code) } };
}

export async function getOverview(session, { today } = {}) {
  return composeOverview(session, {
    moderation, verification, locations, legal_rules: legalRules,
    demand: (period) => getDemand(session, { granularity: 'quarter', start: period.start }),
    report: (period) => findReport(session, { start: period.start }),
    latest: async () => searchAudit(session, {}).entries
  }, { today });
}
