// Loads seed tables into a PGlite database for the M3 PGlite cases (not a test file). Seed files are found by table
// name, never by their NN prefix (build-log Entry 13). Triggers (and so foreign keys) are off while loading.
import fs from 'node:fs';
import path from 'node:path';
import { parseCsv } from '../../lib/db/client.js';

const SEED = path.join('data', 'seed');

export function seedRows(table) {
  const file = fs.readdirSync(SEED).find((f) => new RegExp(`^\\d+_${table}\\.csv$`).test(f));
  if (!file) throw new Error(`No seed file for ${table}`);
  const [header, ...rows] = parseCsv(fs.readFileSync(path.join(SEED, file), 'utf8'));
  return { header, rows: rows.filter((r) => r.length === header.length) };
}

export async function loadSeed(db, tables) {
  await db.exec('RESET ROLE;');
  for (const table of tables) {
    const { header, rows } = seedRows(table);
    await db.exec(`ALTER TABLE public.${table} DISABLE TRIGGER ALL;`);
    const cols = header.join(', ');
    const marks = header.map((_, i) => `$${i + 1}`).join(', ');
    for (const row of rows) {
      await db.query(`INSERT INTO public.${table} (${cols}) VALUES (${marks}) ON CONFLICT DO NOTHING`, row.map((v) => (v === '' ? null : v)));
    }
    await db.exec(`ALTER TABLE public.${table} ENABLE TRIGGER ALL;`);
  }
}
