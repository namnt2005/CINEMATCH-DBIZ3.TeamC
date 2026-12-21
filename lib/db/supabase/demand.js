// Supabase source of the demand index (specs/010-m10-backoffice T065, research R5). FR-003..FR-005, BR-003, Q1, D3.
// The tables have no staff policies for these columns, so the rows are read by the System actor after the role check.
// Every row is read and the shared demandIndex keeps those of the period (the MVP holds a few hundred rows a year).
import { systemDb, rows } from './util.js';
import { demandPeriod, demandBody, sceneTypes } from '../../demand/answer.js';

export async function getDemand(session, params = {}, options = {}) {
  const period = demandPeriod(session, params, options);
  const db = await systemDb();
  const project = rows(await db.from('project').select('project_id, producer_org_id, segment, format, created_at, updated_at')) || [];
  const orgs = rows(await db.from('producer_organisation').select('producer_org_id, country')) || [];
  const country = Object.fromEntries(orgs.map(o => [o.producer_org_id, o.country]));
  const provinces = rows(await db.from('project_province').select('project_id, province_id')) || [];
  const queries = (rows(await db.from('location_query').select('query_id, created_at, attributes')) || [])
    .map(q => ({ query_id: q.query_id, created_at: q.created_at, scene_types: sceneTypes(q.attributes) }));
  const requests = rows(await db.from('collab_request').select('request_id, project_id, status, sent_at')) || [];
  const names = Object.fromEntries((rows(await db.from('province').select('province_id, name')) || []).map(p => [p.province_id, p.name]));
  const projects = project.map(p => ({ ...p, country: country[p.producer_org_id] ?? null }));
  return demandBody({ projects, provinces, queries, requests }, period, names);
}
