import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// T076 (specs/010-m10-backoffice): private file store for the report PDFs, lib/storage/vfda-reports.js (research R6, R11).
// FR-007. The same shape as lib/storage/org-documents.js (memoryAdapter, localAdapter, supabaseAdapter, set…ForTests).
// API chosen by this test: VFDA_REPORTS_BUCKET, reportPathFor(reportId), storeReport(reportId, bytes) → { path },
//   signedReportUrl(path) → { url, expires_in }.
const store = () => import('../../lib/storage/vfda-reports.js');
const REPORT = '3f5f4ebf-471f-5dfc-b044-9841ecab8c88';
const PDF = Buffer.from('%PDF-1.7\n% test report\n');

function fakeSupabaseStorage() {
  const calls = [];
  const bucket = (name) => ({
    upload: async (p, body, opts) => { calls.push(['upload', name, p, opts?.contentType]); return { data: { path: p }, error: null }; },
    createSignedUrl: async (p, seconds) => { calls.push(['signed', name, p, seconds]); return { data: { signedUrl: `https://x.supabase.co/storage/v1/object/sign/${name}/${p}?token=t` }, error: null }; },
    getPublicUrl: (p) => { calls.push(['public', name, p]); return { data: { publicUrl: `https://x/public/${name}/${p}` } }; }
  });
  return { calls, client: { storage: { from: bucket } } };
}

describe('Private store vfda-reports (T076)', () => {
  afterEach(async () => { (await store()).setVfdaReportsForTests(null); });

  test('R6: the bucket is vfda-reports and the path is <report_id>/<uuid>.pdf', async () => {
    const { VFDA_REPORTS_BUCKET, reportPathFor } = await store();
    assert.equal(VFDA_REPORTS_BUCKET, 'vfda-reports');
    assert.match(reportPathFor(REPORT), new RegExp(`^${REPORT}/[0-9a-f-]{36}\\.pdf$`));
  });

  test('R6: exporting again creates a new file (a new path each time)', async () => {
    const { memoryAdapter, setVfdaReportsForTests, storeReport } = await store();
    setVfdaReportsForTests(memoryAdapter());
    const a = await storeReport(REPORT, PDF);
    const b = await storeReport(REPORT, PDF);
    assert.notEqual(a.path, b.path);
    for (const p of [a.path, b.path]) assert.ok(p.startsWith(`${REPORT}/`), p);
  });

  test('R11: on Supabase the file goes to the private bucket and the link is signed for 60 s; no public URL is asked for', async () => {
    const { supabaseAdapter, setVfdaReportsForTests, storeReport, signedReportUrl } = await store();
    const fake = fakeSupabaseStorage();
    setVfdaReportsForTests(supabaseAdapter(fake.client));
    const { path: p } = await storeReport(REPORT, PDF);
    const link = await signedReportUrl(p);
    assert.equal(link.expires_in, 60);
    assert.match(link.url, /token=/);
    assert.deepEqual(fake.calls.find(c => c[0] === 'upload').slice(1), ['vfda-reports', p, 'application/pdf']);
    assert.deepEqual(fake.calls.find(c => c[0] === 'signed').slice(1), ['vfda-reports', p, 60]);
    assert.ok(!fake.calls.some(c => c[0] === 'public'), 'never a public URL');
  });

  test('offline: the local adapter writes into a temp folder outside the repository', async () => {
    const { localAdapter, setVfdaReportsForTests, storeReport, signedReportUrl } = await store();
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vfda-reports-test-'));
    setVfdaReportsForTests(localAdapter(root));
    const { path: p } = await storeReport(REPORT, PDF);
    assert.deepEqual(fs.readFileSync(path.join(root, p)), PDF);
    assert.ok(!path.resolve(root).startsWith(process.cwd()), 'not inside the repository');
    assert.equal((await signedReportUrl(p)).expires_in, 60);
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('the memory adapter keeps the bytes for the signed link', async () => {
    const { memoryAdapter, setVfdaReportsForTests, storeReport, signedReportUrl } = await store();
    setVfdaReportsForTests(memoryAdapter());
    const { path: p } = await storeReport(REPORT, PDF);
    const link = await signedReportUrl(p);
    assert.ok(link.url.length > 0);
    assert.equal(link.expires_in, 60);
  });
});
