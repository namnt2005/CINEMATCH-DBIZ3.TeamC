// Quarterly report PDFs in the private bucket `vfda-reports` (FR-007; specs/010-m10-backoffice T083, research R6, R11).
// The browser never reads or lists the bucket: the server checks the caller, stores a new file at each export
// (<report_id>/<uuid>.pdf) and hands out a signed link of 60 s. Offline the same interface writes under the OS temp
// folder; tests use the in-memory adapter. Same shape as lib/storage/org-documents.js.
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { isSupabase } from '../db/source.js';

export const VFDA_REPORTS_BUCKET = 'vfda-reports';
export const LINK_SECONDS = 60;

export const reportPathFor = (reportId) => `${reportId}/${randomUUID()}.pdf`;

/** Tests: an in-memory store. */
export function memoryAdapter() {
  const objects = new Map();
  return {
    objects,
    async write(p, bytes) { objects.set(p, Buffer.from(bytes)); },
    async signedDownload(p, seconds) { return objects.has(p) ? { url: `memory://${VFDA_REPORTS_BUCKET}/${p}?expires=${seconds}` } : null; }
  };
}

/** Offline: files under <tmp>/cinematch-vfda-reports, served by /api/dev/vfda-reports (development only). */
export function localAdapter(root = path.join(os.tmpdir(), 'cinematch-vfda-reports')) {
  const inside = (p) => {
    const full = path.resolve(root, p);
    if (!full.startsWith(path.resolve(root) + path.sep)) throw new Error('path outside the store');
    return full;
  };
  return {
    root,
    async write(p, bytes) { const full = inside(p); await fs.mkdir(path.dirname(full), { recursive: true }); await fs.writeFile(full, bytes); },
    async read(p) { return fs.readFile(inside(p)).catch(() => null); },
    async signedDownload(p) { return (await fs.stat(inside(p)).catch(() => null)) ? { url: `/api/dev/vfda-reports/${p}` } : null; }
  };
}

/** Supabase Storage through the System client: signed links only, never a public URL (R11). */
export function supabaseAdapter(client) {
  const bucket = () => client.storage.from(VFDA_REPORTS_BUCKET);
  return {
    async write(p, bytes) {
      const { error } = await bucket().upload(p, bytes, { contentType: 'application/pdf', upsert: false });
      if (error) throw new Error('STORAGE_UPLOAD');
    },
    async signedDownload(p, seconds) {
      const { data, error } = await bucket().createSignedUrl(p, seconds);
      return error || !data ? null : { url: data.signedUrl };
    }
  };
}

let testAdapter = null;
/** Tests only: a store used instead of the real one (null restores it). */
export function setVfdaReportsForTests(adapter) { testAdapter = adapter; }
async function store() {
  if (testAdapter) return testAdapter;
  if (isSupabase()) {
    const { getAdminClient } = await import('../supabase/admin.js');
    return supabaseAdapter(await getAdminClient());
  }
  return localAdapter();
}

/** Stores the PDF at a new path for the report; returns { path }. */
export async function storeReport(reportId, bytes) {
  const p = reportPathFor(reportId);
  await (await store()).write(p, bytes);
  return { path: p };
}

/** A signed link of 60 s to a stored report. */
export async function signedReportUrl(p) {
  const signed = await (await store()).signedDownload(p, LINK_SECONDS);
  if (!signed) throw new Error('STORAGE_MISSING');
  return { url: signed.url, expires_in: LINK_SECONDS };
}

