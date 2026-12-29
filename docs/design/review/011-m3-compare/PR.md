# PR: M3 — so sánh địa điểm, chỉ số sẵn sàng của tỉnh, đổi tiêu chí cảnh quay

Nhánh `011-m3-compare` → `main` · Feature `specs/011-m3-compare` · 29/12/2026 · Commit `06f7bd8` … `b971faa`, `fix(M3): reserved slug suffix, province link on SC-16, rainy months wording`

Nhánh này làm US-4 (so sánh tối đa 4 địa điểm, chọn địa điểm chính và dự phòng), US-5 (chỉ số sẵn sàng của tỉnh, SC-18) và phần còn lại của SC-15 (đổi một tiêu chí sang giá trị khác trong danh mục). Mọi lệnh đều chạy offline. **Chưa lệnh nào chạy trên Supabase**: migration chưa đẩy lên, và `test:rls`, `check:supabase` cùng phép đo thời gian T067 là việc của Nam Tran (mục 7). **Chưa có kịch bản trình duyệt nào được chạy**: các kịch bản này đã giao cho Tester (mục 8).

## 1. FR / BR theo từng lát

| Lát | Commit | Yêu cầu | Code chính | Test tự động |
|---|---|---|---|---|
| Kế hoạch | `06f7bd8`, `8a815a8`, `d88563a`, `f63b424` | — | `specs/011-m3-compare/` (plan, research, data-model, contracts, quickstart, tasks); `docs/build/known-limitations.md` | — |
| 1 — SC-15 đổi tiêu chí (US-1) | `7f26128` | FR-012, SR-092, SR-093 | Slug `compare` dành riêng ở `lib/db/admin-shape.js` (bản sửa sau đó đổi sang tự thêm hậu tố, xem dòng *Sửa*); API trích xuất trả thêm `catalog` (lấy từ `config/scene-catalog.json`); `match-view.js` (`changeChip`, `chipOptions`, `mappingLines`); SC-15: bấm nhãn chip mở hộp thoại chọn giá trị trong danh mục, nút *Change* trên dòng ánh xạ, chữ *(changed by you)*, vùng đọc cho trình đọc màn hình | `match-change-chip`, `catalog-for-client`, `contracts/extract-scene-catalog`, `m3-reserved-slug`, `match-edit.spec.js` |
| 2 — So sánh tối đa 4 (US-4 kịch bản 1) | `c541e5c` | FR-016, FR-017, BR-003, Q4 | `lib/locations/basket.js` (tối đa 4, lưu ở sessionStorage); `lib/locations/compare.js` (8 hàng, ✓ / △ / *to verify*); `lib/db/compare.js` (SQLite và Supabase); `GET /api/locations/compare`; ô *So sánh* và khay trên SC-14; nút *Add to comparison* trên SC-16; SC-17 `/locations/compare`; cờ `COMPARE_AND_SHORTLIST` bật | `compare-basket`, `compare-rows`, `contracts/compare-api`, `m3-route-order`, `compare.spec.js` |
| 3 — Địa điểm chính và dự phòng (US-4 kịch bản 2) | `b0c2a8b` | FR-018, BR-008, quyết định 8–9 | Hàm `app_set_shortlist` (Postgres); `lib/db/shortlist.js` (SQLite và Supabase); `GET/POST /api/projects/[id]/shortlist`; chế độ dự án của API so sánh và SC-17 (nút đặt chính/dự phòng, chọn dự án, lý do khi chỉ có quyền xem); liên kết *Compare the shortlist* trên SC-12 | `m3-migration-shortlist` (PGlite), `contracts/shortlist-api`, `contracts/compare-project-api`, `compare-shortlist-mode`, `dashboard-compare-link`, `tests/rls/m3-compare-rls.test.js` |
| 4 — Chỉ số sẵn sàng của tỉnh (US-5) | `c6c7de3` | FR-019, FR-020, BR-006, BR-007, Q4, SR-112, SR-192 – SR-194 | View `v_province_readiness`: một thân SQL dùng cho cả SQLite và Postgres (`lib/db/province-readiness-view.sql`, `lib/provinces/render-view.js`); `lib/provinces/shape.js`; `lib/db/provinces.js` (SQLite và Supabase); `GET /api/provinces/[slug]` (308 với tên cũ, 401 với khách); SC-18 `/provinces/[slug]`; trang công khai `/provinces/method`; hàng 8 của SC-17 và khối #11 của SC-16 lấy số từ view | `province-readiness-view`, `province-readiness-fixture`, `m3-migration-province` (PGlite), `m3-route-order-method`, `contracts/province-api`, `province-view`, `compare-row-readiness`, `province.spec.js` |
| Hoàn thiện | `b971faa` | Hiệu năng trong plan, SC-001, SC-004 | `tests/perf/m3-compare-timing.test.js` (T067: đã viết, **chưa chạy**); 4 ảnh `part-locations-project` chụp lại; tài liệu | — |
| Sửa theo quyết định của Nam Tran (29/12) | `fix(M3): reserved slug suffix, province link on SC-16, rainy months wording` | R3, FR-016, SR-112, BR-003, Q4 | **Dòng 106**: tên trùng slug dành riêng (`compare`, `match`, `search`, `extract-scene`) thì tự đặt hậu tố trống đầu tiên (`compare-2`, `compare-3`, …) qua `resolveSlug`, ở cả SQLite và Supabase. Câu trả lời khi tạo có thêm `requested_slug`; SC-35 báo *Slug đã được đặt thành …*; bỏ lỗi `SLUG_RESERVED`. **Dòng 114**: tên tỉnh trên breadcrumb SC-16 là link tới `/provinces/[slug]`; khách đi qua `/login?next=…` (`provincePageHref`, thêm `province.slug` vào dữ liệu SC-16). **Dòng 108**: giữ code, sửa research R4 dòng 6 | `m3-reserved-slug` (viết lại), `sc16-province-link`, `compare-weather-empty` |

Không sửa test cũ nào của `main`. Riêng `tests/unit/m3-reserved-slug.test.js` (test T003 do chính nhánh này viết) được viết lại theo quyết định dòng 106, vì nó khẳng định lỗi `SLUG_RESERVED` mà quyết định đã bỏ. `docs/spec/`, `docs/screens/` và `data/` không đổi (`start_feature.py --check` OK; seed và `load_check` PASS, `git status` sạch dưới `data/`).

## 2. Migration mới

### `supabase/migrations/20261223000100_m3_compare_province.sql`

- Chỉ **thêm**, không sửa migration cũ nào. Ngày 29/12/2026 Nam Tran xác nhận file này chưa được đẩy lên, nên phần view của lát 4 được viết nối vào cùng file (T056).
- Nội dung:
  - `public.app_set_shortlist(project, location, role)`, SECURITY DEFINER. Chỉ chủ dự án hoặc thành viên có quyền sửa mới gọi được; người chỉ có quyền xem bị từ chối với `FORBIDDEN`, người ngoài dự án với `PROJECT_NOT_FOUND`. Địa điểm chưa đăng thì báo `NOT_PUBLISHED`. Mỗi dự án chỉ có một địa điểm chính: đặt địa điểm chính mới thì địa điểm chính cũ thành dự phòng. Hàm trả về điểm *Locations* mới. Không cho UPDATE hay DELETE trực tiếp.
  - `public.v_province_readiness`: các thành phần C1–C4, cỡ mẫu n, nhãn *small sample* khi n < 10, số thành phần k, điều kiện đủ dữ liệu (5 địa điểm đã xác minh và liên hệ trong 12 tháng), chỉ số NUMERIC(5,2). Thu hồi mọi quyền của `PUBLIC` và `anon`; chỉ cấp SELECT cho `authenticated` (Q4).
- Đã chạy trên PGlite 0.6.4 (cài tạm, không thêm vào dependency): `m3-migration-shortlist` cùng `m3-migration-province` đạt 10/10. View Postgres cho đúng các hàng của công thức trên seed và trên bộ dữ liệu giả của Ninh Bình; `anon` bị từ chối.
- Việc đẩy migration lên `cinematch-dev` là của Nam Tran (mục 7).

## 3. Ảnh tham chiếu (`tests/visual/__screenshots__/`)

Ảnh cũ chỉ được chụp lại sau khi Nam Tran duyệt, và chỉ bằng `--update-snapshots` trên đúng các test liên quan. Không sửa code test cũ nào.

| Lát | Ảnh cũ chụp lại (ngày duyệt) | Lý do | Ảnh mới |
|---|---|---|---|
| 1 | `loc-sc15-04-confirm`, `loc-sc15-06-fallback`, `loc-sc15-08-edited`, mỗi ảnh ×4 = 12 (28/12) | Dòng ánh xạ có thêm nút *Change* | `loc-sc15-09/10/11-*`: 12 |
| 2 | `loc-sc14-default` ×4, `loc-sc14-filters-open` ×3, `loc-sc16-guest`, `loc-sc16-no-photo`, `loc-sc16-member`, mỗi ảnh ×4 = 19 (28/12) | Bật cờ nên có ô *So sánh* trên SC-14 và nút *Add to comparison* trên SC-16 | `cmp-*`: 20 |
| 3 | `proj-sc12-default` ×4, `cmp-sc17-default/full/too-many` ×4 = 16 (29/12) | Có liên kết *Compare the shortlist* trên SC-12 và nút đặt địa điểm trên SC-17 | `cmp-sc17-project-*`, `cmp-sc17-choose`, …: 12 |
| 4 | `loc-sc16-member` w360/w390/w1440, `cmp-sc17-project-owner/view/choose` ×4 = 15 (29/12) | Có khối chỉ số tỉnh trên SC-16 và hàng 8 lấy số từ view | `prov-*`: 16 (che dòng *Last updated*) |
| Hoàn thiện | `part-locations-project` ×4 = 4 (29/12) | Khi chạy toàn bộ mới thấy ảnh này: ô *So sánh* của lát 2 làm trang SC-14 trong không gian dự án dài thêm khoảng 500 px. `partners.spec.js` không được chạy ở lát 2 | — |

`loc-sc16-member-w768` đã cũ: ảnh chưa có khối chỉ số tỉnh, nhưng phần khác biệt vẫn nằm dưới ngưỡng điểm ảnh nên test vẫn đạt. Ảnh này chưa được chụp lại (build-log §3 dòng 117, chờ Nam Tran quyết).

Chưa ảnh nào được so với frame Figma: các frame SC-17 và SC-18 chưa được xuất (quyết định 14). Các màn được dựng theo Screen Spec, mockup trong `docs/screens/img/` và token.

## 4. Kết quả kiểm (offline, 29/12/2026)

| Lệnh | Kết quả |
|---|---|
| `npm test` | 1509 test: 1504 đạt, 0 lỗi, 5 bỏ qua (3 test bỏ qua có từ trước; 2 ca PGlite khi không đặt `M3_PGLITE`) |
| `npm run build` | OK |
| `npm run build:ci-check` | OK; danh sách route có `/locations/compare`, `/provinces/[slug]`, `/provinces/method`, `/api/provinces/[slug]` |
| `npm run check:i18n` | vi/en đủ |
| `npm run check:ui` | OK, tổng U1–U5 bằng baseline `{"U1":0,"U2":3,"U3":0,"U4":0,"U5":2}` |
| `npm run test:visual` (chạy riêng, sau build) | Lần 1: 386 đạt, **4 lỗi** (`part-locations-project`), 6 bỏ qua. Sau khi chụp lại có duyệt: **390 đạt, 0 lỗi, 6 bỏ qua** |
| Sau bản sửa: `npm test` | 1519 test: 1514 đạt, 0 lỗi, 5 bỏ qua (RED trước: 16 test, 10 đỏ) |
| Sau bản sửa: `npm run build`, `check:i18n`, `check:ui` | OK; vi/en đủ; bằng baseline |
| Sau bản sửa: `npm run test:visual` | **390 đạt, 0 lỗi, 6 bỏ qua**. Hai lần chạy trước đó đỏ 18 ảnh admin (SC-34, SC-37, SC-41), vì server dev admin không tải được font *Inter* từ Google Fonts và lưu font dự phòng vào `.next/visual-admin/`. Nam Tran đã duyệt xoá cache này; không ảnh chuẩn nào đổi |
| `uv run tools/start_feature.py --check` | OK |
| `python3 tools/build_supabase.py --check` | OK |
| `python3 data/seed/generate_seed.py && python3 data/seed/check_seed.py` | PASS (50 bảng, 463 dòng), `data/` sạch |
| `python3 data/schema/load_check.py` | SQLite PASS |
| PGlite (`M3_PGLITE=…`) | `m3-migration-shortlist` + `m3-migration-province`: 10/10 |
| `npm run test:rls`, `npm run check:supabase` | **Chưa chạy**, việc của Nam Tran sau `db push` |
| `RUN_PERF=1 … tests/perf/m3-compare-timing.test.js` (T067) | **Chưa chạy**, theo yêu cầu, để Nam Tran chạy |

## 5. Các điểm của build-log §3

| Dòng | Nội dung | Trạng thái |
|---|---|---|
| 106 | Slug dành riêng: research R3 ghi `compare-2`, còn bản dựng ban đầu thì từ chối | Đã giải quyết 29/12: tự thêm hậu tố, thông báo *Slug đã được đặt thành …* |
| 107 | SC-17 dựng theo mockup vì frame chưa xuất; nút PDF chưa làm (`docs/build/known-limitations.md` dòng 1) | Giao design keeper so với frame Figma khi duyệt PR (M3C-24) |
| 108 | `rainy_months = []` | Đã giải quyết 29/12: `[]` = không có tháng nào → *đạt*; chỉ NULL → *cần xác minh*; đã sửa research R4 |
| 113 | SC-18 có C1–C4, không có biểu đồ, *Last updated* tính khi mở trang | Giao design keeper so với frame Figma khi duyệt PR (M3C-24) |
| 114 | Link tỉnh trên breadcrumb SC-16 | Đã giải quyết 29/12: link tới SC-18, khách đi qua đăng nhập |
| 117 | `loc-sc16-member-w768` đã cũ nhưng vẫn đạt. Ảnh SC-16 cũng chưa có màu link breadcrumb mới (dưới ngưỡng) | Mở: chờ Nam Tran duyệt chụp lại |
| 118 | Quyết định dòng 106 ghi *compare, method…*. `method` là route cạnh `/provinces/[slug]`, nơi slug lấy từ seed. Cạnh `/locations/[slug]` thì danh sách là `compare`, `match`, `search`, `extract-scene`; có test báo lỗi khi thêm thư mục tĩnh mới mà quên đưa vào danh sách | Mở: Nguyễn Trần Nam xác nhận danh sách |

## 6. Người duyệt (chủ file, AGENTS.md §7)

| Phần | Người duyệt |
|---|---|
| `app/`, `lib/`, `config/`, `specs/011-m3-compare/`, `supabase/migrations/` | Nguyễn Trần Nam |
| `tests/` (gồm ảnh tham chiếu), `docs/test/tester-backlog.md` | Trịnh Loan Trang |
| `docs/build/build-log.md`, `docs/build/known-limitations.md`, `docs/ai-use-log.md` | Nguyễn Quốc Tuấn |
| Ảnh `cmp-*`, `prov-*` so với Screen Spec SC-17, SC-18 | Nguyễn Linh Chi |

## 7. Việc trên Supabase của Nam Tran (M3C-N1, tác tử không chạy)

1. `npx supabase db push --remote`: đẩy `20261223000100_m3_compare_province.sql` (`app_set_shortlist` và `v_province_readiness`).
2. `node scripts/seed-supabase.mjs --reset`.
3. `npm run test:rls`, gồm `tests/rls/m3-compare-rls.test.js` (T036, T050). Kết quả mong đợi:
   - Người ngoài dự án nhận `PROJECT_NOT_FOUND`.
   - Chủ dự án đặt địa điểm chính, điểm lên 75 rồi 100.
   - Thành viên chỉ có quyền xem nhận `FORBIDDEN`.
   - Không ai UPDATE hay DELETE trực tiếp được.
   - Khách đọc view thì nhận 0 dòng hoặc bị từ chối; thành viên đọc được 34 dòng.
4. `npm run check:supabase`.
5. Không bắt buộc: `RUN_PERF=1 node --import ./scripts/test-env.mjs --test tests/perf/m3-compare-timing.test.js` (T067). Đo 5 lần, lần chậm nhất phải dưới 1 s, với API so sánh 4 địa điểm và `/api/provinces/ninh-binh`. Ghi thời gian đo được vào build-log.

## 8. Chưa làm: kịch bản trình duyệt — giao Tester (docs/test/tester-backlog.md)

- 26 kịch bản, M3C-01 … M3C-26, *assigned to Tester*, chưa chạy (M3C-24 là việc của design keeper khi duyệt PR). Các kịch bản này chạy trên localhost, rồi trên Preview sau M3C-N1:
  - M3C-01 … 03: lát 1;
  - M3C-04 … 09: lát 2;
  - M3C-10 … 14: lát 3;
  - M3C-15 … 21: lát 4;
  - M3C-22: SC-004, xem mã nguồn trong cửa sổ riêng tư (T069);
  - M3C-23: SC-001, đo giờ đi từ mô tả cảnh đến danh sách 3 địa điểm, dưới 10 phút (T070);
  - M3C-24: design keeper so SC-17, SC-18 với frame Figma khi duyệt PR;
  - M3C-25: link tỉnh trên SC-16 (khách và thành viên);
  - M3C-26: tạo hai địa điểm tên *Compare* trên SC-35 → `compare-2`, `compare-3`.
- M3C-21 chưa chạy được trên seed (*seed chưa có tỉnh đủ dữ liệu*). Offline, trường hợp này đã có `tests/unit/province-readiness-fixture.test.js` kiểm.
