// Commentary of the quarterly report (FR-006, BR-004, SR-403; specs/010-m10-backoffice T080, research R7).
// draftCommentary(index, { env, client }) drafts VI and EN narratives from the aggregated figures only:
//   - Gemini when LLM_PROVIDER=gemini and GEMINI_API_KEY and GEMINI_MODEL are set (client injectable, M2/M5 pattern);
//   - a deterministic template when LLM_PROVIDER=mock, outside production only;
//   - otherwise no draft (method none): the screen says *Draft unavailable — write it by hand*.
// verifyReferences(text, index) lists every number that lacks an [I1]…[I6] tag or is not a figure of its indicator.
// Nothing here logs the key or the model's text.
const TAG = /\[(I[1-6])\]/y;
const NUMBER = /\d+(?:[.,]\d+)?/y;
const EXEMPT = [
  /Q[1-4]\b/y,                         // the quarter of the period
  /\d{1,2}\/\d{1,2}(?:\/\d{4})?(?!\d)/y, // dates such as 01/07 or 30/09/2026
  /20\d\d(?!\d)/y                       // years
];

const near = (a, b) => Math.abs(a - b) < 0.05;

/** The figures an indicator may be quoted with: its values and its sample size (post_launch: none). */
export function allowedFigures(indicator) {
  if (!indicator || indicator.status === 'post_launch') return [];
  const out = [indicator.sample_size];
  const v = indicator.value;
  if (indicator.status !== 'ok' || !v) return out;
  if (indicator.id === 'I1' || indicator.id === 'I2') out.push(...v.map(c => c.count));
  if (indicator.id === 'I3') out.push(...(v.provinces || []).map(p => p.count), ...(v.scene_types || []).map(s => s.count));
  if (indicator.id === 'I5') out.push(...[v.base, v.requested, v.confirmed, v.requested_pct, v.confirmed_pct].filter(x => typeof x === 'number'));
  return out.filter(x => typeof x === 'number');
}

const isBoundary = (ch) => ch === undefined || !/[\p{L}\p{N}_]/u.test(ch);

/** Splits a text into numbers, tags and sentence ends, skipping dates, years and quarters. */
function tokens(text) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    const prev = text[i - 1];
    let matched = false;
    if (isBoundary(prev)) {
      for (const re of EXEMPT) {
        re.lastIndex = i;
        const m = re.exec(text);
        if (m && isBoundary(text[i + m[0].length])) { i += m[0].length; matched = true; break; }
      }
    }
    if (matched) continue;
    TAG.lastIndex = i;
    const tag = TAG.exec(text);
    if (tag) { out.push({ type: 'tag', id: tag[1] }); i += tag[0].length; continue; }
    if (/\d/.test(text[i]) && !/[\p{L}\d]/u.test(prev ?? '')) {
      NUMBER.lastIndex = i;
      const m = NUMBER.exec(text);
      out.push({ type: 'number', raw: m[0], value: Number(m[0].replace(',', '.')) });
      i += m[0].length;
      continue;
    }
    if (/[.!?;\n]/.test(text[i]) && (i + 1 >= text.length || /\s/.test(text[i + 1]))) out.push({ type: 'end' });
    i += 1;
  }
  return out;
}

/** The numbers of a text that fail: [{ number, tag }] (tag null when the number has none). */
export function verifyReferences(text, index) {
  const byId = Object.fromEntries((index?.indicators || []).map(i => [i.id, i]));
  const list = tokens(String(text || ''));
  const failing = [];
  list.forEach((tok, k) => {
    if (tok.type !== 'number') return;
    let tag = null;
    for (let j = k + 1; j < list.length; j += 1) {
      if (list[j].type === 'tag') { tag = list[j].id; break; }
      if (list[j].type !== 'tag') break;
    }
    if (!tag) {
      // the tag may follow after words ("4 projects [I1]"): look further, up to the next number or sentence end
      for (let j = k + 1; j < list.length && list[j].type !== 'number' && list[j].type !== 'end'; j += 1) {
        if (list[j].type === 'tag') { tag = list[j].id; break; }
      }
    }
    if (!tag || !allowedFigures(byId[tag]).some(a => near(a, tok.value))) failing.push({ number: tok.raw, tag });
  });
  return failing;
}

/** Unreferenced numbers of both narratives, each once per language. */
export function unreferencedOf(narratives, index) {
  const out = [];
  for (const [lang, text] of [['vi', narratives.narrative_vi], ['en', narratives.narrative_en]]) {
    for (const f of verifyReferences(text || '', index)) out.push({ ...f, lang });
  }
  return out;
}

// ---- mock template (deterministic, SR-403: figures only where the index has them) ------------------------------
const FORMAT = {
  en: { feature: 'feature film', documentary: 'documentary', commercial: 'commercial', tv: 'TV programme', music_video: 'music video' },
  vi: { feature: 'phim truyện', documentary: 'phim tài liệu', commercial: 'quảng cáo', tv: 'chương trình truyền hình', music_video: 'video ca nhạc' }
};
const NAME = {
  en: { I1: 'Projects by segment and format', I2: 'Origin market of producers', I3: 'Top provinces and scene types', I4: 'Budget scale of location needs', I5: 'Conversion', I6: 'Most reported bottleneck' },
  vi: { I1: 'Dự án theo phân khúc và thể loại', I2: 'Thị trường gốc của nhà sản xuất', I3: 'Tỉnh và loại bối cảnh', I4: 'Quy mô ngân sách cho nhu cầu bối cảnh', I5: 'Chuyển đổi', I6: 'Vướng mắc được báo nhiều nhất' }
};
const pctText = (lang, n) => (lang === 'vi' ? String(n).replace('.', ',') : String(n));

function sentence(lang, ind) {
  const tag = `[${ind.id}]`;
  if (ind.status === 'post_launch') {
    return lang === 'vi' ? `${NAME.vi[ind.id]} ${tag}: sau khi ra mắt — chưa có nguồn dữ liệu.` : `${NAME.en[ind.id]} ${tag}: post-launch — no data source yet.`;
  }
  if (ind.status !== 'ok' || !ind.value) {
    return lang === 'vi' ? `${NAME.vi[ind.id]} ${tag}: chưa đủ dữ liệu trong kỳ này.` : `${NAME.en[ind.id]} ${tag}: not enough data in this period.`;
  }
  const v = ind.value;
  if (ind.id === 'I1') {
    const top = v[0];
    return lang === 'vi'
      ? `Trong kỳ có ${ind.sample_size} dự án ${tag} được tạo; nhóm lớn nhất là phân khúc ${top.segment}, ${FORMAT.vi[top.format] ?? top.format} với ${top.count} dự án ${tag}.`
      : `${ind.sample_size} projects ${tag} were created in the period; the largest group is segment ${top.segment}, ${FORMAT.en[top.format] ?? top.format} with ${top.count} projects ${tag}.`;
  }
  if (ind.id === 'I2') {
    const top = v[0];
    return lang === 'vi'
      ? `Thị trường gốc dẫn đầu là ${top.country} với ${top.count} dự án ${tag} trên tổng ${ind.sample_size} ${tag}.`
      : `The leading origin market is ${top.country} with ${top.count} projects ${tag} out of ${ind.sample_size} ${tag}.`;
  }
  if (ind.id === 'I3') {
    const parts = [];
    const s = v.scene_types?.[0];
    const p = v.provinces?.[0];
    if (lang === 'vi') {
      if (s) parts.push(`loại bối cảnh được tìm nhiều nhất là ${s.scene_type} với ${s.count} lượt ${tag}`);
      if (p) parts.push(`tỉnh được chọn nhiều nhất là ${p.name ?? p.province_id} với ${p.count} dự án ${tag}`);
      return parts.length ? `Về bối cảnh, ${parts.join('; ')}.` : `${NAME.vi.I3} ${tag}: chưa đủ dữ liệu trong kỳ này.`;
    }
    if (s) parts.push(`the most searched scene type is ${s.scene_type} with ${s.count} queries ${tag}`);
    if (p) parts.push(`the most chosen province is ${p.name ?? p.province_id} with ${p.count} projects ${tag}`);
    return parts.length ? `For locations, ${parts.join('; ')}.` : `${NAME.en.I3} ${tag}: not enough data in this period.`;
  }
  if (ind.id === 'I5') {
    const req = typeof v.requested_pct === 'number' ? (lang === 'vi' ? ` (${pctText('vi', v.requested_pct)}% ${tag})` : ` (${v.requested_pct}% ${tag})`) : '';
    const conf = typeof v.confirmed_pct === 'number' ? (lang === 'vi' ? ` (${pctText('vi', v.confirmed_pct)}% ${tag})` : ` (${v.confirmed_pct}% ${tag})`) : '';
    return lang === 'vi'
      ? `Trong ${v.base} dự án ${tag}, ${v.requested} ${tag} đã gửi ít nhất một yêu cầu hợp tác${req} và ${v.confirmed} ${tag} đã có hợp tác được xác nhận${conf}.`
      : `Of ${v.base} projects ${tag}, ${v.requested} ${tag} sent at least one collaboration request${req} and ${v.confirmed} ${tag} reached a confirmed partnership${conf}.`;
  }
  return '';
}

export function mockCommentary(index) {
  const inds = index?.indicators || [];
  return {
    narrative_vi: inds.map(i => sentence('vi', i)).filter(Boolean).join(' '),
    narrative_en: inds.map(i => sentence('en', i)).filter(Boolean).join(' ')
  };
}

// ---- Gemini ------------------------------------------------------------------------------------------------------
export function buildCommentaryRequest(index, model) {
  const figures = (index?.indicators || []).map(({ id, status, sample_size, value }) => ({ id, status, sample_size, value }));
  return {
    model,
    contents: 'Write two short commentaries (Vietnamese and English) on the Vietnam film demand index of one period, '
      + 'for VFDA staff to reread. Use only the figures given. After every number write the reference tag of its indicator, '
      + 'for example "6 projects [I1]". Do not estimate: an indicator with status not_enough_data must be called "not enough data", '
      + 'and one with status post_launch "post-launch — no data source yet", each with its tag and no figure. '
      + `Period (JSON): ${JSON.stringify(index?.period ?? null)}. Indicators (JSON): ${JSON.stringify(figures)}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: { type: 'OBJECT', properties: { narrative_vi: { type: 'STRING' }, narrative_en: { type: 'STRING' } }, required: ['narrative_vi', 'narrative_en'] }
    }
  };
}

async function geminiClient(apiKey) {
  const { GoogleGenAI } = await import('@google/genai');
  return new GoogleGenAI({ apiKey });
}

const NONE = { method: 'none', narrative_vi: null, narrative_en: null, unreferenced: [] };

export async function draftCommentary(index, { env = process.env, client, timeoutMs = 20000 } = {}) {
  const provider = String(env.LLM_PROVIDER || '').toLowerCase();
  if (provider === 'mock') {
    if (env.NODE_ENV === 'production') return { ...NONE };
    const out = mockCommentary(index);
    return { method: 'mock', ...out, unreferenced: unreferencedOf(out, index) };
  }
  if (provider !== 'gemini' || !env.GEMINI_API_KEY || !env.GEMINI_MODEL) return { ...NONE };
  let timer;
  try {
    const ai = client || await geminiClient(env.GEMINI_API_KEY);
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('TIMEOUT')), timeoutMs); });
    const response = await Promise.race([ai.models.generateContent(buildCommentaryRequest(index, env.GEMINI_MODEL)), timeout]);
    const parsed = JSON.parse(response?.text ?? '{}');
    const vi = typeof parsed.narrative_vi === 'string' ? parsed.narrative_vi.trim() : '';
    const en = typeof parsed.narrative_en === 'string' ? parsed.narrative_en.trim() : '';
    if (!vi || !en) return { ...NONE };
    const out = { narrative_vi: vi, narrative_en: en };
    return { method: 'gemini', ...out, unreferenced: unreferencedOf(out, index) };
  } catch {
    console.warn('M10 report commentary: the model draft is unavailable');   // no key, no model text
    return { ...NONE };
  } finally {
    clearTimeout(timer);
  }
}
