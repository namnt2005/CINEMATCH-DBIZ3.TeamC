// node:sqlite source of the demand index (specs/010-m10-backoffice T065, research R5). FR-003..FR-005, BR-003, Q1, D3.
import { query } from '../client.js';
import { demandPeriod, demandBody, sceneTypes } from '../../demand/answer.js';

export async function getDemand(session, params = {}, options = {}) {
  const period = demandPeriod(session, params, options);
  const projects = query(`SELECT p.project_id, p.segment, p.format, o.country, p.created_at, p.updated_at
    FROM project p LEFT JOIN producer_organisation o ON o.producer_org_id = p.producer_org_id`);
  const provinces = query('SELECT project_id, province_id FROM project_province');
  const queries = query('SELECT query_id, created_at, attributes FROM location_query')
    .map(q => ({ query_id: q.query_id, created_at: q.created_at, scene_types: sceneTypes(q.attributes) }));
  const requests = query('SELECT request_id, project_id, status, sent_at FROM collab_request');
  const names = Object.fromEntries(query('SELECT province_id, name FROM province').map(p => [p.province_id, p.name]));
  return demandBody({ projects, provinces, queries, requests }, period, names);
}
