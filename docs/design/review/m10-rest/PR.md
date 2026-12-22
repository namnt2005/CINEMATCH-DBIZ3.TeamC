# PR: M10 back office — slices 2–5 (audit log, demand index, quarterly report, overview)

Branch `010-m10-rest` → `main` · Feature `specs/010-m10-backoffice` · 22/12/2026 · Commits `0a7510f` … `fix(M10): reports bucket, created_at tests, SC-38 visual, quickstart checks`

Slice 1 (moderation, US-1) đã vào `main` qua PR #22. Nhánh này thêm lát 2–5, sửa hai test của lát 1 và các lỗi tìm thấy sau lần kiểm offline. Mọi lệnh đều chạy offline hoặc trên `cinematch-dev`. **Chưa có kịch bản trình duyệt nào được chạy**: phần đó đã giao cho Tester (xem mục cuối).

## 1. FR / BR theo từng lát

| Lát | Commit | Yêu cầu | Code chính | Test tự động |
|---|---|---|---|---|
| 2 — Nhật ký kiểm toán (US-4, P1) | `9457e6c` | FR-008, FR-009, BR-005, SC-004, SR-413 | `lib/audit/view.js`; `lib/db/audit-log.js` (SQLite và Supabase); `app/api/admin/audit/route.js` (chỉ admin); SC-41 `app/admin/audit/` | `m10-audit-append-only`, `m10-audit-trace` (30 / 30 hành động), `audit-view`, `audit-search-data`, `contracts/audit-api`, `tests/rls/m10-rls.test.js` |
| 3 — Chỉ số nhu cầu (US-2, P2) | `5c29a22` | FR-003, FR-004, FR-005, BR-003, Q1, D3 | `lib/demand/` (kỳ, chỉ số, view); `lib/db/demand.js`; `app/api/admin/demand/route.js` (staff, admin); SC-39 `app/admin/demand/` (bảng số và biểu đồ SVG) | `demand-period`, `demand-index`, `demand-data`, `demand-view`, `contracts/demand-api` |
| 4 — Báo cáo quý (US-3, P2) | `355e651` | FR-006, FR-007, BR-004, BR-005, D2 | `lib/reports/` (bản nháp bình luận mock hoặc Gemini, kiểm tham chiếu `[I1]`–`[I6]`, PDF); `lib/storage/vfda-reports.js` (link ký 60 s); `lib/db/reports.js`; 5 route; SC-40 `app/admin/reports/` | `report-commentary`, `report-view`, `report-pdf`, `vfda-reports-storage`, `reports-data`, `m10-migration-reports` (PGlite), `contracts/reports-api` |
| 5 — Tổng quan (SC-34) | `0c90d58` | FR-004; SR-371 – SR-375; OQ 4, OQ 11 | `lib/overview/compose.js`; `lib/db/overview.js`; `app/api/admin/overview/route.js`; SC-34 `app/admin/page.js`; link *Admin* trên header cho `vfda_staff`, `vfda_legal`, `admin` | `overview-data`, `contracts/overview-api`, `admin-header-link`, `admin-menu` |

Thay đổi dữ liệu D3 (`project.created_at`, `location_query.created_at`) đi qua generator: sửa `tools/dm_model2.py`, `data/seed/generate_seed.py` và `data/seed/seed_rules.py`, rồi dựng lại `data/` và `data/schema/`. Không sửa tay file sinh ra nào; `docs/spec/` và `docs/screens/` không đổi.

## 2. Migration mới

### 2.1 `supabase/migrations/20261222000100_m10_reports.sql`

- Chỉ **thêm**. `20261112000100_m10_backoffice.sql` (đã ở `main`) giữ nguyên bản của `main` (`git diff main` rỗng).
- Nội dung:
  - Hai cột `created_at` (D3), `DEFAULT now()`.
  - Đóng ghi trực tiếp vào `quarterly_report`: thu hồi INSERT, UPDATE, DELETE của `anon` và `authenticated`, và bỏ policy `rls_quarterly_report_update_vfda_staff` (research R11). Mọi lần ghi đi qua các hàm `SECURITY DEFINER` bên dưới.
  - Ba hàm `app_save_quarterly_report`, `app_mark_report_reread` (người đọc lại lấy từ `auth.uid()`) và `app_export_report` (từ chối khi chưa đọc lại hoặc thiếu một trong hai bình luận).
  - Trigger `app.audit_quarterly_report` ghi `report.reread` và `report.export`.
  - Giữ CHECK `ck_quarterly_report_reread_before_export`.
- `20261101000100_schema.sql` được dựng lại bằng `tools/build_supabase.py`. Bản dựng lại chỉ thêm hai cột `created_at`.
- Đã chạy hai lần trên PGlite. Việc đẩy migration lên `cinematch-dev` (`npx supabase db push --remote`) là của Nam Tran (T112).

### 2.2 `supabase/migrations/20261222000200_m10_reports_bucket.sql` (T114)

- Chỉ **thêm**, chạy lại được. Tạo bucket riêng `vfda-reports` theo đúng cách M4 (`org-documents`) và M5 (`project-documents`):
  - Chỉ chạy khi có schema `storage`.
  - Không công khai, chỉ PDF, 25 MB.
  - `ON CONFLICT` giữ bucket ở trạng thái riêng khi chạy lại.
- Chính sách truy cập theo quyết định của Nam Tran ngày 22/12/2026:
  - Có hai policy trên `storage.objects`: SELECT và INSERT cho `authenticated`, chỉ với `bucket_id = 'vfda-reports'`.
  - Điều kiện là `app.has_role('vfda_staff')`, hàm SECURITY DEFINER; admin được tính theo D5.
  - Không có gì cho `anon` hay public, không có UPDATE hay DELETE.
  - Điểm này khác research R11 (*no object policy*).
- Máy chủ vẫn lưu file và ký link 60 s sau khi tự kiểm vai (`lib/storage/vfda-reports.js`).
- Trước migration này, không migration nào tạo bucket, nên lần xuất PDF đầu tiên trên Supabase sẽ lỗi.
- Test `tests/unit/m10-reports-bucket.test.js` được viết trước và đã thấy đỏ (5/6). Với `M10_PGLITE` đạt 6/6: staff và admin ghi và đọc được; legal, member, partner và anon bị từ chối; bucket khác vẫn đóng.

## 3. Các bản sửa

| Sửa | Commit | Nội dung |
|---|---|---|
| Test lát 1 | `0a7510f` | `moderation-api.test.js`: kiểm số dòng audit trước và sau một quyết định bị từ chối (409 `NOT_PENDING`). Trước đây test đòi mục đó không có dòng audit nào, sai với dữ liệu seed. `org-profile-data.test.js`: theo D1, nội dung sửa phải chờ duyệt, không còn hiện ngay. Cả hai được Nam Tran duyệt (build-log §3 dòng 86, 87). Thêm `.codex/` vào `.gitignore` |
| Middleware cho `vfda_legal` | `f926321` | `vfda_legal` vào được `/admin` (chỉ thẻ luật nháp), `/admin/legal-rules` và API của hai trang này. Mọi đường dẫn `/admin/*` khác vẫn chặn. Test viết trước và đã thấy đỏ (`admin-gate-legal.test.js`) |
| Header ở 768 px | `f926321` | `app/components/ui/header.js` đo độ rộng các link. Vai nào không vừa một hàng thì chuyển sang bố cục 768 (link ở hàng riêng) hoặc menu gập; link không còn xuống hai hàng. Kiểm ở `/dev/ui` cho 6 vai × 4 bề rộng (`header-roles.spec.js`) |
| SC-39 | `dfe140f` | Test chụp ảnh chọn tab *Biểu đồ* khi màn dưới 768 px, nên ảnh biểu đồ 360/390 nay thật sự là biểu đồ |
| SC-41 | `f926321`, `dfe140f` | Ở 1280/1440 px, 4 ô lọc nằm một hàng và nút xuống dưới, không cắt chữ. Đến 390 px, danh sách người rộng hết khung, đệm theo token; tên dài nhất hiện đủ ở 360 px, cả VI và EN |
| Test PGlite của báo cáo | `dfe140f` | Lỗi ở chính test: test đọc `audit_log` khi đang đóng vai staff, mà RLS chỉ cho admin đọc. `audits()` nay đọc bằng vai chủ rồi lấy lại vai. Với `M10_PGLITE`: 18 / 18 |

## 4. Kết quả kiểm

Mười lệnh offline được chạy tại `dfe140f`. Sáu lệnh được chạy lại sau các bản sửa của converge (§5), trước commit cuối; cột *Lần cuối* ghi kết quả đó.

| Lệnh | Kết quả (`dfe140f`) | Lần cuối |
|---|---|---|
| `python3 data/seed/generate_seed.py && python3 data/seed/check_seed.py` | PASS, `data/` sạch | — |
| `python3 data/schema/load_check.py` | PASS | — |
| `python3 tools/build_supabase.py --check` | OK | — |
| `uv run tools/start_feature.py --check` | OK | — |
| `npm test` | 1377 test: 1375 đạt, 0 lỗi, 2 bỏ qua (ca PGlite khi không đặt `M10_PGLITE`) | 1388 test: 1385 đạt, 0 lỗi, 3 bỏ qua |
| `npm run build` | OK | OK |
| `npm run build:ci-check` | OK | OK |
| `npm run check:ui` | OK, tổng U1–U5 bằng baseline | OK, bằng baseline |
| `npm run check:i18n` | vi/en đủ | vi/en đủ |
| `npm run test:visual` | 70 đạt, 0 lỗi, 6 bỏ qua | 79 đạt, 0 lỗi, 9 bỏ qua |
| `npm run test:rls` (Nam Tran, `cinematch-dev`) | xanh, gồm `tests/rls/m10-rls.test.js` (T046) | chưa chạy lại; bucket mới cần `db push` trước |
| `npm run check:supabase` (Nam Tran, `cinematch-dev`) | xanh | chưa chạy lại |

## 5. Kết quả `/speckit-converge` và các bản sửa theo sau

- FR-001 … FR-009 đều có code và test. Kết quả là *tasks_appended*: thêm Phase 9 (T114, T115) vào `tasks.md`.
- Nam Tran đã quyết ngày 22/12/2026, và các việc sau đều nằm trong commit cuối:
  - **T114** đã xong: bucket `vfda-reports` và chính sách truy cập (§2.2).
  - **T115** đã xong: quickstart *Offline checks* ghi thêm lệnh cài Playwright, `check:ui`, `check:i18n` và `test:visual`; *Prerequisites* ghi ba migration của M10 và bucket.
  - **T008 / T014** đã xong: `tests/unit/m10-created-at.test.js` đạt 5/5 ngay lần đầu, vì code đã có từ lát 3. Test kiểm `created_at` khi tạo mới, kiểm việc lọc theo kỳ (tháng này có, tháng trước không) và kiểm `DEFAULT now()` trên PostgreSQL.
  - **T037** đã xong: ảnh SC-38 (§6).
  - **T109** hoãn sang E6 (kiểm tra khả năng truy cập tự động).
  - **T111** (SC-001) giao Tester, mã kịch bản M10-15.
  - **T110** (các điểm thiết kế) vẫn mở.
- Ảnh SC-38 cho thấy hai lỗi bố cục có sẵn từ lát 1, chưa sửa (build-log Entry 30):
  - Ở 360/390 px, tiêu đề bảng so sánh bị ép vào một cột hẹp, mỗi dòng một từ.
  - Ở 1440 px, tiêu đề cột *Người gửi và thời gian* của hàng chờ bị cắt, và cột *Đã thay đổi* chạm mép panel.

## 6. Ảnh tham chiếu (`tests/visual/__screenshots__/`)

Mỗi ảnh có bản ở 4 bề rộng: w360, w390, w768, w1440.

| Màn | Ảnh | Trạng thái |
|---|---|---|
| SC-34 | `sc34-overview-admin` | mới |
| SC-38 | `sc38-first-item`, `sc38-reason-error` (4 bề rộng); `sc38-en` (chỉ 1440) | mới (T037); ghi lại cả hai lỗi bố cục ở §5 |
| SC-39 | `sc39-q3-table`, `sc39-q3-charts`, `sc39-september` | mới |
| SC-40 | `sc40-empty`, `sc40-seed-report` | mới |
| SC-41 | `sc41-list`, `sc41-thu-ha-september`, `sc41-date-error` | mới |
| `/dev/ui` | `dev-ui-w768`, `dev-ui-w1440` | đổi: header theo vai (gập ở 768, link ở hàng riêng ở 1440) |

- Tổng cộng 45 ảnh mới và 2 ảnh đổi.
- Không ảnh nào được so với frame Figma: Figma MCP bị giới hạn gói Starter. Các màn được dựng theo Screen Spec và mockup trong `docs/screens/img/`. Phần khác biệt ghi ở build-log Entry 25–28.

## 7. Người duyệt (chủ file, AGENTS.md §7)

| Phần | Người duyệt |
|---|---|
| `app/`, `lib/`, `specs/010-m10-backoffice/`, `middleware.js`, `app/components/site-header.js`, `app/components/ui/header.js`, `supabase/migrations/` (gồm bucket mới) | Nguyễn Trần Nam |
| `data/`, `tools/dm_model2.py` | Nguyễn Huy Trung |
| `tests/`, `docs/test/tester-backlog.md` | Trịnh Loan Trang |
| `docs/build/build-log.md`, `docs/ai-use-log.md` | Nguyễn Quốc Tuấn |

## 8. Chưa làm: kịch bản trình duyệt — giao Tester (docs/test/tester-backlog.md)

- Ngày 22/12/2026, Nguyễn Trần Nam quyết định giao các kịch bản trình duyệt của lát 2–5 cho Tester. Các kịch bản này chạy trên localhost, Preview và Production; tác tử không chạy bước nào.
- Có 15 kịch bản: M10-01 đến M10-14 cho lát 2–5, gồm cả phiên đo giờ SC-002 và kiểm tra của người thứ hai SC-003; thêm M10-15 là phiên đo giờ SC-001 của lát 1 (T111).
- Trong `tasks.md`, các task T056, T072, T094 và T107 vẫn được đánh dấu, nhưng chỉ cho phần offline; cạnh mỗi task có ghi mã kịch bản tương ứng. Phần trình duyệt của chúng, các ý trình duyệt và SC-001/002/003 của T112, cùng T111, được ghi *assigned to Tester*. T111 và T112 vẫn mở.
