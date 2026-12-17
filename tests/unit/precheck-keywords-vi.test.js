import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Sample rules A9-VIOL and A9-CRIME (data/seed/generate_samples.py, keywords asked by Nam Tran) and the SC-48 note on the
// limits of keyword mode (M2 FR-011 fallback, BR-003 wording). The summary is invented.
const vi = JSON.parse(fs.readFileSync('lib/i18n/vi.json', 'utf8'));
const en = JSON.parse(fs.readFileSync('lib/i18n/en.json', 'utf8'));
const GUEST = { role: 'guest', isAuthenticated: false, userId: null };
const MOCK = { LLM_PROVIDER: 'mock' };
const VI_STORY = 'Ở một thị trấn ven biển, ông chủ tiệm cầm đồ bị sát hại vào đêm mưa bão. Cảnh sát nghi ngờ vụ việc liên quan '
  + 'đến một vụ cướp xảy ra tuần trước ở chợ cá. Cô con gái của ông quyết định tự tìm sự thật, đi qua những con hẻm nhỏ và '
  + 'những quán cà phê quen thuộc của cha mình.';

describe('Keyword mode finds the new sample keywords', () => {
  test('the sample file carries the keywords for A9-VIOL and A9-CRIME', () => {
    const rows = fs.readFileSync('data/seed/samples/legal_rule_samples.csv', 'utf8');
    for (const w of ['sát hại', 'án mạng', 'ẩu đả', 'tấn công', 'hung thủ', 'thi thể', 'murder', 'killed', 'assault', 'corpse', 'vụ cướp', 'robbery']) {
      assert.ok(rows.includes(w), w);
    }
  });

  test('a Vietnamese summary with "bị sát hại" and "vụ cướp" gives A9-VIOL and A9-CRIME in keyword mode', async () => {
    const { runPrecheck } = await import('../../lib/db/precheck.js');
    assert.ok(VI_STORY.trim().split(/\s+/).length >= 20);
    const out = await runPrecheck(GUEST, { text: VI_STORY, lang: 'vi' }, { env: MOCK });
    assert.equal(out.method, 'keywords');
    const codes = out.findings.map(f => f.rule_code);
    assert.ok(codes.includes('A9-VIOL'), JSON.stringify(codes));
    assert.ok(codes.includes('A9-CRIME'), JSON.stringify(codes));
    assert.equal(out.findings.find(f => f.rule_code === 'A9-VIOL').quoted_text, 'sát hại');
    assert.equal(out.findings.find(f => f.rule_code === 'A9-CRIME').quoted_text, 'vụ cướp');
  });
});

describe('SC-48: the limits of keyword mode when nothing is found', () => {
  test('the note shows only for keyword mode with no finding', async () => {
    const { keywordLimitKey } = await import('../../lib/content-check/view.js');
    assert.equal(keywordLimitKey({ method: 'keywords', findings: [] }), 'precheck.method.keywords_limit');
    assert.equal(keywordLimitKey({ method: 'keywords', findings: [{ rule_code: 'A9-MIL' }] }), null);
    assert.equal(keywordLimitKey({ method: 'gemini', findings: [] }), null);
  });

  test('the note exists in both languages, as asked, with no banned word (BR-003)', async () => {
    // asked wording, with "diễn đạt" → "diễn tả": "đạt" is on the BR-003 banned list (lib/content-check/wording.js)
    assert.equal(vi['precheck.method.keywords_limit'], 'Chế độ từ khoá chỉ tìm đúng các từ trong bộ quy tắc và có thể bỏ sót cách diễn tả khác.');
    assert.ok(en['precheck.method.keywords_limit']);
    const { findBanned } = await import('../../lib/content-check/wording.js');
    assert.deepEqual(findBanned(en['precheck.method.keywords_limit'], 'en'), []);
    assert.deepEqual(findBanned(vi['precheck.method.keywords_limit'], 'vi'), []);
  });

  test('SC-48 shows the note', () => {
    assert.match(fs.readFileSync('app/pre-check/r/[id]/result-view.js', 'utf8'), /keywordLimitKey/);
  });
});
