// The quarterly report PDF (FR-007; specs/010-m10-backoffice T082, research R8). Built with React.createElement (no JSX)
// so node --test loads it; Noto Sans from lib/pdf/fonts carries the Vietnamese diacritics. Text header only: no logo
// until VFDA provides one (Open question 8). The PDF is a fixed bilingual document, so its labels are written here.
import path from 'node:path';
import React from 'react';
import { Document, Page, View, Text, Font, StyleSheet, renderToBuffer } from '@react-pdf/renderer';
import { quarterOf } from '../demand/period.js';

const h = React.createElement;
const FAMILY = 'NotoSans';
const FONT_FILES = ['NotoSans-Regular.ttf', 'NotoSans-Bold.ttf'].map(f => path.join(process.cwd(), 'lib', 'pdf', 'fonts', f));

function registerFonts() {
  if (Font.getRegisteredFontFamilies().includes(FAMILY)) return;
  Font.register({ family: FAMILY, fonts: [{ src: FONT_FILES[0], fontWeight: 400 }, { src: FONT_FILES[1], fontWeight: 700 }] });
  Font.registerHyphenationCallback(word => [word]);
}

const NAMES = {
  I1: 'Projects by segment and format · Dự án theo phân khúc và thể loại',
  I2: 'Origin market of producers · Thị trường gốc của nhà sản xuất',
  I3: 'Top provinces and scene types · Tỉnh và loại bối cảnh',
  I4: 'Budget scale of location needs · Quy mô ngân sách',
  I5: 'Conversion: project → request → partnership · Chuyển đổi',
  I6: 'Most reported bottleneck · Vướng mắc được báo nhiều nhất'
};
const STATUS = {
  not_enough_data: 'Not enough data · Chưa đủ dữ liệu',
  post_launch: 'Post-launch — no data source yet · Sau khi ra mắt — chưa có nguồn dữ liệu'
};

const s = StyleSheet.create({
  page: { fontFamily: FAMILY, fontSize: 9.5, paddingTop: 56, paddingBottom: 48, paddingHorizontal: 40, color: '#1f2933' },
  header: { position: 'absolute', top: 20, left: 40, right: 40, borderBottomWidth: 1, borderBottomColor: '#0b2e4f', paddingBottom: 4 },
  headerText: { fontFamily: FAMILY, color: '#0b2e4f', fontWeight: 700, fontSize: 10 },
  footer: { position: 'absolute', bottom: 18, left: 40, right: 40, fontFamily: FAMILY, fontSize: 8, color: '#5b6670' },
  title: { fontFamily: FAMILY, fontSize: 15, fontWeight: 700, marginBottom: 2 },
  meta: { fontFamily: FAMILY, fontSize: 8.5, color: '#5b6670', marginBottom: 12 },
  section: { fontFamily: FAMILY, fontSize: 11, fontWeight: 700, marginTop: 12, marginBottom: 4 },
  row: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#d5dbe0', paddingVertical: 4 },
  id: { fontFamily: FAMILY, width: 22, fontWeight: 700 },
  name: { fontFamily: FAMILY, flex: 3, paddingRight: 6 },
  value: { fontFamily: FAMILY, flex: 4, paddingRight: 6 },
  n: { fontFamily: FAMILY, width: 44, textAlign: 'right' },
  narrative: { fontFamily: FAMILY, lineHeight: 1.45 }
});

const dmy = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
function vnDateTime(value) {
  const t = Date.parse(value);
  if (Number.isNaN(t)) return '';
  const d = new Date(t + 7 * 3600e3).toISOString();
  return `${dmy(d.slice(0, 10))} ${d.slice(11, 16)}`;
}

export function periodLabel(period) {
  const year = String(period?.start || '').slice(0, 4);
  if (period?.granularity === 'month') return `${String(period.start).slice(5, 7)}/${year}`;
  if (period?.granularity === 'year') return year;
  return `Q${quarterOf(period?.start)} ${year}`;
}

/** VFDA_Q3-2026_demand-index.pdf */
export function reportFileName(period) {
  return `VFDA_Q${quarterOf(period.start)}-${String(period.start).slice(0, 4)}_demand-index.pdf`;
}

function valueText(ind) {
  if (ind.status !== 'ok' || !ind.value) return STATUS[ind.status] ?? STATUS.not_enough_data;
  const v = ind.value;
  if (ind.id === 'I1') return v.map(c => `${c.segment} · ${c.format}: ${c.count}`).join('; ');
  if (ind.id === 'I2') return v.map(c => `${c.country}: ${c.count}`).join('; ');
  if (ind.id === 'I3') {
    return [(v.provinces || []).map(p => `${p.name ?? p.province_id}: ${p.count}`).join('; '),
      (v.scene_types || []).map(x => `${x.scene_type}: ${x.count}`).join('; ')].filter(Boolean).join(' | ');
  }
  if (ind.id === 'I5') {
    const pct = (x) => (typeof x === 'number' ? ` (${x} %)` : '');
    return `created ${v.base}; requested ${v.requested}${pct(v.requested_pct)}; confirmed ${v.confirmed}${pct(v.confirmed_pct)}`;
  }
  return '';
}

/** The element tree of the report. input = { period, indicators, narrative_vi, narrative_en, reread_by_name, reread_at, exported_at } */
export function buildReportDocument(input) {
  const label = periodLabel(input.period);
  const header = `VFDA · CINEMATCH — Demand index ${label}`;
  const reread = `Reread by ${input.reread_by_name ?? '—'} on ${vnDateTime(input.reread_at)} · Đã đọc lại: ${input.reread_by_name ?? '—'}`;
  return h(Document, { title: header, language: 'vi' },
    h(Page, { size: 'A4', wrap: true, style: s.page },
      h(View, { fixed: true, style: s.header }, h(Text, { style: s.headerText }, header)),
      h(Text, { fixed: true, style: s.footer, render: ({ pageNumber, totalPages }) => `${reread} · Exported ${vnDateTime(input.exported_at)} · ${pageNumber} / ${totalPages}` }),
      h(Text, { style: s.title }, `Vietnam Film Demand Index · Chỉ số nhu cầu quay phim tại Việt Nam`),
      h(Text, { style: s.meta }, `${label} (${dmy(input.period?.start)}–${dmy(input.period?.end)}) · Computed from CINEMATCH records only; fewer than 5 records read Not enough data.`),
      h(Text, { style: s.section }, 'Indicators · Chỉ số'),
      ...(input.indicators || []).map(ind => h(View, { key: ind.id, style: s.row, wrap: false },
        h(Text, { style: s.id }, ind.id),
        h(Text, { style: s.name }, NAMES[ind.id] ?? ind.id),
        h(Text, { style: s.value }, valueText(ind)),
        h(Text, { style: s.n }, `n = ${ind.sample_size}`))),
      h(Text, { style: s.section }, 'Nhận định (Tiếng Việt)'),
      h(Text, { style: s.narrative }, input.narrative_vi || ''),
      h(Text, { style: s.section }, 'Commentary (English)'),
      h(Text, { style: s.narrative }, input.narrative_en || ''),
      h(Text, { style: s.meta }, reread)));
}

export async function renderReportPdf(input) {
  registerFonts();
  return renderToBuffer(buildReportDocument(input));
}
