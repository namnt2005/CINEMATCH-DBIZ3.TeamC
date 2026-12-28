// FR-016, spec edge case *fifth location refused*, data-model §2 (specs/011-m3-compare T017): the comparison basket
// is a list of 0–4 slugs in sessionStorage['cinematch.compare'], remembered on reload, tested without a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const basket = () => import('../../lib/locations/basket.js');

function fakeStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), map };
}

test('data-model §2: the key is cinematch.compare and the maximum is 4', async () => {
  const { BASKET_KEY, MAX_COMPARE } = await basket();
  assert.equal(BASKET_KEY, 'cinematch.compare');
  assert.equal(MAX_COMPARE, 4);
});

test('edge case: add refuses a fifth slug with refused "max" and keeps the four', async () => {
  const { add } = await basket();
  let slugs = [];
  for (const s of ['trang-an', 'tam-coc', 'ha-long', 'cai-rang']) {
    const r = add(slugs, s);
    assert.equal(r.refused, null);
    slugs = r.slugs;
  }
  const fifth = add(slugs, 'phong-nha');
  assert.equal(fifth.refused, 'max');
  assert.deepEqual(fifth.slugs, ['trang-an', 'tam-coc', 'ha-long', 'cai-rang']);
});

test('FR-016: add ignores a duplicate and keeps insertion order; remove takes one out', async () => {
  const { add, remove } = await basket();
  const r = add(['trang-an', 'tam-coc'], 'trang-an');
  assert.equal(r.refused, null);
  assert.deepEqual(r.slugs, ['trang-an', 'tam-coc']);
  assert.deepEqual(remove(['trang-an', 'tam-coc', 'ha-long'], 'tam-coc'), ['trang-an', 'ha-long']);
  assert.deepEqual(remove(['trang-an'], 'unknown'), ['trang-an']);
});

test('R2: fromAddress keeps the first 4 valid slugs and returns the rest as dropped', async () => {
  const { fromAddress } = await basket();
  const r = fromAddress('trang-an,tam-coc,,ha-long,Bad Slug!,cai-rang,phong-nha');
  assert.deepEqual(r.slugs, ['trang-an', 'tam-coc', 'ha-long', 'cai-rang']);
  assert.deepEqual(r.dropped, ['Bad Slug!', 'phong-nha']);
  assert.deepEqual(fromAddress('trang-an,trang-an').slugs, ['trang-an'], 'duplicates count once');
  assert.deepEqual(fromAddress(null), { slugs: [], dropped: [] });
});

test('data-model §2: a bad stored value reads as empty', async () => {
  const { read, BASKET_KEY } = await basket();
  for (const bad of ['not json', '{"a":1}', '[1,2]', '["trang-an",5]']) {
    const storage = fakeStorage();
    storage.setItem(BASKET_KEY, bad);
    assert.deepEqual(read(storage), [], `"${bad}" reads as empty`);
  }
  assert.deepEqual(read(fakeStorage()), [], 'nothing stored reads as empty');
  assert.deepEqual(read(null), [], 'no storage (server render) reads as empty');
});

test('FR-016: remembered on reload — write then read gives the same slugs, and so does a later read', async () => {
  const { read, write, BASKET_KEY } = await basket();
  const storage = fakeStorage();
  write(storage, ['tam-coc', 'trang-an', 'cai-rang']);
  assert.equal(storage.map.get(BASKET_KEY), JSON.stringify(['tam-coc', 'trang-an', 'cai-rang']));
  assert.deepEqual(read(storage), ['tam-coc', 'trang-an', 'cai-rang']);
  // a reload: the module state is gone, only the storage remains
  const again = await import(`../../lib/locations/basket.js?reload=${Date.now()}`);
  assert.deepEqual(again.read(storage), ['tam-coc', 'trang-an', 'cai-rang']);
});
