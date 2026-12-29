// Renders the one body of v_province_readiness (lib/db/province-readiness-view.sql) for a database (specs/011-m3-compare
// research R8), as lib/readiness/render-view.js does for v_project_readiness. The leading comment block is dropped.
import fs from 'node:fs';
import path from 'node:path';

const TEMPLATE = path.join(process.cwd(), 'lib', 'db', 'province-readiness-view.sql');
const PARTS = {
  sqlite: {
    today: () => "date('now')",
    // verified_at is ISO 8601 text with its offset; julianday reads the offset
    within_months: (col, months) => `julianday(${col}) >= julianday('now', '-${months} months')`,
    json_has_int: (arr, id) => `EXISTS (SELECT 1 FROM json_each(${arr}) j WHERE CAST(j.value AS INTEGER) = ${id})`
  },
  postgres: {
    today: () => 'CURRENT_DATE',
    within_months: (col, months) => `${col} >= now() - interval '${months} months'`,
    json_has_int: (arr, id) => `${arr} @> to_jsonb(${id})`
  }
};

/** The SELECT of the view for 'sqlite' or 'postgres'. */
export function renderProvinceView(dialect) {
  const parts = PARTS[dialect];
  if (!parts) throw new Error(`Unknown dialect for the province readiness view: ${dialect}`);
  const body = fs.readFileSync(TEMPLATE, 'utf8').split('\n').filter((line) => !line.startsWith('--')).join('\n');
  return body
    .replace(/\{\{today\}\}/g, () => parts.today())
    .replace(/\{\{within_months:([\w.]+),(\d+)\}\}/g, (m, col, months) => parts.within_months(col, months))
    .replace(/\{\{json_has_int:([\w.]+),([\w.]+)\}\}/g, (m, arr, id) => parts.json_has_int(arr, id))
    .trim() + '\n';
}
