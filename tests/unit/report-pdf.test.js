import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// T075 (specs/010-m10-backoffice): the quarterly report PDF, lib/reports/report-pdf.js (research R8). FR-007.
// API chosen by this test (the M5 pattern of lib/pdf/bilingual-pdf.js):
//   buildReportDocument(input) → a @react-pdf element tree;  renderReportPdf(input) → Buffer;  reportFileName(period) → string
//   input = { period, indicators, narrative_vi, narrative_en, reread_by_name, reread_at, exported_at }
const pdf = () => import('../../lib/reports/report-pdf.js');
const INPUT = {
  period: { granularity: 'quarter', start: '2026-07-01', end: '2026-09-30' },
  indicators: [
    { id: 'I1', status: 'ok', sample_size: 6, value: [{ segment: 'A', format: 'feature', count: 4 }, { segment: 'B', format: 'tv', count: 2 }] },
    { id: 'I2', status: 'ok', sample_size: 6, value: [{ country: 'GB', count: 3 }, { country: 'JP', count: 3 }] },
    { id: 'I3', status: 'not_enough_data', sample_size: 3, value: null },
    { id: 'I4', status: 'post_launch', sample_size: 0, value: null },
    { id: 'I5', status: 'ok', sample_size: 6, value: { base: 6, requested: 4, confirmed: 2, requested_pct: 66.7, confirmed_pct: null } },
    { id: 'I6', status: 'post_launch', sample_size: 0, value: null }
  ],
  narrative_vi: 'Trong quý, có 6 dự án [I1] được tạo; nhà sản xuất đến từ Vương quốc Anh và Nhật Bản.',
  narrative_en: 'In the quarter, 6 projects [I1] were created by producers from the United Kingdom and Japan.',
  reread_by_name: 'Nguyễn Thị Thu Hà',
  reread_at: '2026-12-20T09:00:00+07:00',
  exported_at: '2026-12-22T10:00:00+07:00'
};

function walk(el, out = []) {
  if (!el || typeof el !== 'object') return out;
  if (Array.isArray(el)) { el.forEach(c => walk(c, out)); return out; }
  out.push(el);
  walk(el.props?.children, out);
  return out;
}
function textOf(el) {
  if (el == null || typeof el === 'boolean') return '';
  if (typeof el === 'string' || typeof el === 'number') return String(el);
  if (Array.isArray(el)) return el.map(textOf).join('');
  const own = typeof el.props?.render === 'function' ? String(el.props.render({ pageNumber: 1, totalPages: 1 }) ?? '') : '';
  return own + textOf(el.props?.children);
}

describe('FR-007: the quarterly report PDF (T075)', () => {
  test('FR-007, R8: header VFDA · CINEMATCH — Demand index Q3 2026, the six indicators with sample sizes, both narratives, Reread by', async () => {
    const { buildReportDocument } = await pdf();
    const text = textOf(buildReportDocument(INPUT));
    assert.ok(text.includes('VFDA · CINEMATCH — Demand index Q3 2026'), 'header');
    for (const id of ['I1', 'I2', 'I3', 'I4', 'I5', 'I6']) assert.ok(text.includes(id), id);
    for (const n of ['n = 6', 'n = 3', 'n = 0']) assert.ok(text.includes(n), n);
    assert.ok(text.includes(INPUT.narrative_vi), 'VI narrative');
    assert.ok(text.includes(INPUT.narrative_en), 'EN narrative');
    assert.ok(text.includes('Reread by Nguyễn Thị Thu Hà'), 'reread line');
  });

  test('FR-007: no logo until VFDA provides one (OQ 8) — the header is text only', async () => {
    const { Image } = await import('@react-pdf/renderer');
    const { buildReportDocument } = await pdf();
    assert.equal(walk(buildReportDocument(INPUT)).filter(n => n.type === Image).length, 0);
  });

  test('R8: Vietnamese glyphs use Noto Sans from lib/pdf/fonts; the module has no JSX', async () => {
    const { buildReportDocument } = await pdf();
    const nodes = walk(buildReportDocument(INPUT));
    const families = nodes.map(n => [n.props?.style].flat().find(s => s?.fontFamily)?.fontFamily).filter(Boolean);
    assert.ok(families.length > 0 && families.every(f => /noto/i.test(f)), `fonts: ${[...new Set(families)]}`);
    const src = fs.readFileSync('lib/reports/report-pdf.js', 'utf8');
    assert.ok(/lib['"\s,/]+pdf['"\s,/]+fonts|pdf\/fonts/.test(src), 'fonts come from lib/pdf/fonts');
    assert.doesNotMatch(src, /<\s*(Document|Page|View|Text)\b/, 'React.createElement, no JSX');
  });

  test('SC-40: the file name is VFDA_Q3-2026_demand-index.pdf', async () => {
    const { reportFileName } = await pdf();
    assert.equal(reportFileName(INPUT.period), 'VFDA_Q3-2026_demand-index.pdf');
  });

  test('plan Performance Goals: the PDF is built in under 5 s and is a real PDF', async () => {
    const { renderReportPdf } = await pdf();
    const t0 = performance.now();
    const buf = await renderReportPdf(INPUT);
    assert.ok(performance.now() - t0 < 5000, 'under 5 s');
    assert.equal(Buffer.from(buf).subarray(0, 5).toString(), '%PDF-');
  });
});
