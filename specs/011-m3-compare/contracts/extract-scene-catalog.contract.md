# Contract: catalogue in the scene extraction answer (FR-012, SC-15 SR-092, SR-093; build-log §3 row 93)

Feature: `011-m3-compare` · [research.md](../research.md) R11 · [data-model.md](../data-model.md) §6 · Decision 13

| Route | Who | Body | Answer |
|---|---|---|---|
| `POST /api/locations/extract-scene` | anyone | `{ description }` (10–1000 characters, unchanged) | **200** the current answer (`attributes`, `valid_attributes`, `mapped_synonyms`, `rejected`, `provider`, `fallback`, …), unchanged, **plus** `catalog: { version, scene_types[], era[], crowd_scale[], time_of_day[] }`. 400 as today |

Rules:

- **Additive change**: no existing field is renamed or removed, so the existing tests `tests/contracts/extract-scene.test.js` and `extract-scene-provider.test.js` stay as they are. A new test file checks `catalog`.
- **Source**: `catalog` is read from `config/scene-catalog.json` through `lib/catalog/validator.js`. It is the same object the validator uses, so a value the page offers is always accepted (FR-012).
- **Also in fallback**: `catalog` is returned in fallback mode too (rule-based extractor), because the chips stay editable there (spec edge case).
- **No search value**: no description text or personal data is added to the answer, and the catalogue holds no location name (BR-001).
