# PR: E3 đợt 2 — G-PROJ trên Light v4

Nhánh `integration/ui-batch2` → `main` · 22/12/2026 · Commit `a25c59d` … `docs(ui): close integration/ui-batch2, scenarios assigned to Tester`

Đợt 2 của E3 dựng lại không gian dự án (G-PROJ) bằng component trong `app/components/ui/`, CSS Modules và token của `app/styles/tokens.css`. Mọi chữ hiển thị đều đi qua `lib/i18n` (vi và en). Field, route, `next=`, `project=`, `segment=` (chỉ đọc) và `docCode` giữ nguyên. Không màn nào tràn ngang ở 360 px. Đợt này không sửa `lib/` (ngoài từ điển i18n), `app/api/`, `supabase/`, `data/`, `docs/spec/` hay `docs/screens/`, và không sửa test cũ. **Chưa kịch bản trình duyệt nào được chạy bằng tài khoản thành viên thật.** Các kịch bản đó đã giao cho Tester trong `docs/test/tester-backlog.md` (E3-46 … E3-95).

## 1. Màn đã làm

| Cụm | Commit | Màn | Ảnh chụp (`tests/visual/__screenshots__/`, 4 bề rộng) |
|---|---|---|---|
| Khung và tổng quan | `a25c59d` | Khung không gian dự án và thanh bên dự án (X-05), SC-10 Danh sách dự án, SC-11 Tạo dự án, SC-12 Tổng quan dự án, SC-13 Cài đặt dự án | 40 ảnh: `proj-sc10-*`, `proj-sc11-*`, `proj-sc12-*`, `proj-sc13-*` |
| Nội dung và hồ sơ | `ce7254f` | `/projects/[id]/content` (mẫu SC-48), SC-27 Hồ sơ, SC-26 Bộ tài liệu, SC-28 Bản nháp song ngữ, SC-29 Dòng thời gian | 48 ảnh: `proj-content-*`, `proj-sc26-*` … `proj-sc29-*` |
| Thông báo và tư vấn | `f33b1e8` | SC-32 Thông báo tỉnh và trang in, SC-33 Yêu cầu tư vấn VFDA | 32 ảnh: `proj-sc32-*`, `proj-sc33-*` |

Checklist từng màn và kết quả: `docs/design/groups/proj.md`. `ui/project-nav` có thêm `vertical`. File mới `app/projects/plain.js` chép các dòng `node:sqlite` sang JSON thường trước khi đưa vào client component (build-log §3 dòng 96).

Ràng buộc riêng đã giữ:

- **Không tính lại điểm ở giao diện**: SC-12 đọc `v_project_readiness`; mục Hậu cần hiện *—*.
- **SC-26**:
  - thứ tự upload-url → PUT có chữ ký → POST documents; PUT lỗi thì dừng trước POST (ảnh `proj-sc26-upload-failed`);
  - ≤ 25 MB, chỉ PDF/DOCX;
  - ba nhóm law/common/location;
  - `segment=` chỉ đọc.
- **SC-28**:
  - nguồn chỉ đọc; hai cột từ 768 px;
  - DOCX ≤ 4 MB;
  - ô đồng ý trả phí chỉ hiện khi cần và ban đầu bỏ chọn;
  - tự lưu sau 2 giây; lưu lỗi thì giữ chữ và *Save again* lưu lại đúng đoạn đó (ảnh `proj-sc28-save-error`);
  - sửa đoạn đã hiệu đính thì đoạn đó trở về *chưa hiệu đính*;
  - *Confirm whole document* chỉ hiện cho đối tác `confirmed` có đủ hai NDA;
  - watermark PDF trên mọi trang (renderer không đổi).
- **SC-29**:
  - không dùng từ cấm BR-003: nhãn tiếng Anh *passed* đổi thành *overdue* (build-log §3 dòng 99);
  - SC-12, SC-27 và SC-29 cùng ngày, vì đều lấy qua `getTimeline`.
- **SC-32**: hệ thống không gửi thư; câu *không thay thế giấy phép* luôn hiện; trang in không ghi gì.
- **X-05**: `project=` được giữ khi sang `/locations`, `/partners`, `/consult`.

**SC-12 mục #11 "hoạt động gần đây": chưa dựng.** Hàm duy nhất trong `lib/` là `listNotifications(userId)`. Hàm này lấy theo người dùng, còn bảng `notification` không có cột dự án. Muốn lọc theo dự án thì phải sửa `lib/`, mà E3 không được sửa `lib/`. Việc này được ghi là việc còn lại ở build-log §3 dòng 100.

## 2. Kết quả lệnh (22/12/2026, máy của Nam Tran, macOS)

| Lệnh | Kết quả |
|---|---|
| `npm test` | 1391 test: **1388 pass, 0 fail, 3 skipped** (các ca PGlite khi không có `M10_PGLITE`) |
| `npm run build` | OK |
| `npm run build:ci-check` | OK |
| `npm run check:i18n` | OK: `vi.json` và `en.json` đầy đủ |
| `npm run check:ui` | OK: số hiện tại bằng baseline (bảng mục 3) |
| `npm run test:visual` | **270 passed, 0 failed, 6 skipped** (6,4 phút; 6 test bỏ qua là test menu gập dưới 768 px chạy ở bề rộng từ 768 trở lên và ngược lại) |
| `uv run tools/start_feature.py --check` | OK |
| `python3 tools/build_supabase.py --check` | OK |
| `python3 data/seed/check_seed.py` | PASS |
| `python3 data/schema/load_check.py` | SQLite PASS: 50 bảng, 463 dòng |
| `git diff --stat main -- lib app/api supabase data docs/spec docs/screens` | Không trống, nhưng chỉ có `lib/i18n/en.json` và `lib/i18n/vi.json`, mỗi file +19 dòng và chỉ thêm. Đó là 19 khoá mới, gồm `drafts.save_again`, `timeline.state.*`, `timeline.table.show`, `notices.steps.label`, `notices.step_state.*`… Luật "chữ qua lib/i18n" bắt buộc phải có các khoá này. `app/api/`, `supabase/`, `data/`, `docs/spec/`, `docs/screens/` không đổi. Chưa có `tests/rls/` vì việc đó để dành cho đợt 3 |

`test:visual` chạy một mình, sau khi `next build` đã xong.

## 3. `check:ui` trước và sau

| Luật | Trước nhánh (cuối đợt 1) | Cuối nhánh |
|---|---|---|
| U1 màu thô | 333 | **198** |
| U2 style inline (ngoài width) | 767 | **422** |
| U3 | 0 | 0 |
| U4 font-family | 1 | 1 |
| U5 control thô ngoài `ui/` | 193 | **121** |

`docs/design/ui-baseline.json` = {U1 198, U2 422, U3 0, U4 1, U5 121}. Lần chạy `check-ui --update` ở bước đóng nhánh không giảm thêm.

## 4. Task đã đóng

- **M5 T051** [X]:
  - phần chữ đã xong từ 11/11/2026;
  - phần bố cục đóng nhờ ảnh `test:visual`: SC-26 và SC-29 ở 360 px; SC-28 hai cột ở 768 px và một cột ở 360 px; không tràn ngang.
- **M7 T001** [X]: chạy baseline ngày 22/12/2026 trên `integration/ui-batch2`, tất cả đạt. Kết quả ghi ở quickstart §Results, mục *Baseline — 22/12/2026*.

Các task chỉ cần lệnh nhưng còn phần online thì để mở. Các lệnh offline đã chạy, đạt, và đã ghi vào quickstart §Results:

- **M2 T066**:
  - `check-i18n` và `i18n-no-hardcoded` đạt;
  - ảnh 360 px có cho SC-03, SC-48, SC-30, SC-31, SC-27, SC-29 và dải SC-12;
  - riêng SC-37 (`/admin/legal-rules`) chưa có ảnh nên giao Tester (E3-63).
- **M2 T067**: các lệnh offline đạt; SC-001 đã đo ngày 10/11/2026. Còn `npm run test:rls` và `npm run check:supabase` (Nam Tran).
- **M5 T052**: các lệnh offline đạt, kể cả `build:ci-check`; PDF đã đo ngày 11/11/2026. Còn `npm run test:rls` và `npm run check:supabase` (Nam Tran).

## 5. Task giao Tester (ghi *assigned to Tester* trong `tasks.md`)

| Task | Việc | Kịch bản |
|---|---|---|
| M2 T053 | quickstart Slice 3 bước 1–4 (hồ sơ) | E3-54 … E3-57 |
| M2 T065 | quickstart Slice 4 bước 1–5 (dòng thời gian, 360 px) | E3-58 … E3-62 |
| M2 T066 | SC-37 ở 360 px (không có ảnh offline) | E3-63 |
| M5 T027 | quickstart Slice 1 bước 1–6 (bộ tài liệu) | E3-64 … E3-69 |
| M5 T047 | quickstart Slice 2 bước 1–7 và 6b (bản nháp, hiệu đính, cổng NDA) | E3-70 … E3-77 |
| M5 T050 | quickstart Slice 3 bước 1–3 (đếm ngược) | E3-78 … E3-80 |
| M7 T026 | quickstart Slice 1 bước 2–8 và 7b. Bước 1 (`npm test`) đã đạt | E3-81 … E3-88 |
| M7 T033 | quickstart Slice 2 bước 1–3 (tỉnh trả lời) | E3-89 … E3-91 |
| M7 T044 | quickstart Slice 3 bước 1–4. E3-93 gửi email thật, nên chỉ chạy sau khi reviewer đồng ý | E3-92 … E3-95 |
| Màn của đợt (G-PROJ) | đăng nhập thành viên thật, điện thoại, bàn phím, các trạng thái seed không tạo được | E3-46 … E3-53 |

`tester-backlog.md` có thêm câu: "Ảnh màn thành viên của đợt 2 chụp bằng vai staff (MOCK_STAFF_USER_ID); Tester kiểm header và quyền của thành viên trên các màn /projects/*". Bảng tài khoản có thêm Sophie Laurent (chủ *Rice and Salt*) và tài khoản đối tác Bến Xưa.

Task của đợt 1 đã xử lý khi đóng `integration/ui-batch1`: SYS T065, M1 T018, T023, M2 T043, T077, M3 T042 đã giao Tester; SYS T069 và T070 vẫn mở. Task của đợt 3 (M4, M3 publish T030, M2 T023) để dành cho đợt 3.

## 6. Conflicts mới

Không có. Các việc còn mở ghi ở build-log §3:

- dòng 95: frame Figma chưa xuất PNG;
- dòng 97: `/locations` và `/partners` chưa đọc `project=`; `/requests` chưa có thanh bên dự án;
- dòng 98: ảnh thành viên mang header staff;
- dòng 100: SC-12 *Recent activity* cần dữ liệu thông báo theo dự án.

## 7. Ảnh chính

Mọi ảnh nằm trong `tests/visual/__screenshots__/`.

- SC-12: `proj-sc12-default-w1440.png`
- SC-27: `proj-sc27-default-w1440.png`
- SC-26, PUT lỗi thì dừng trước POST: `proj-sc26-upload-failed-w1440.png`
- SC-28, lưu lỗi rồi lưu lại, ở 768 px: `proj-sc28-save-error-w768.png`
- SC-29: `proj-sc29-default-w1440.png`
- SC-32 ở 360 px: `proj-sc32-default-w360.png`
- SC-32, trang in: `proj-sc32-print-w1440.png`
- SC-33 mở từ dự án: `proj-sc33-project-w1440.png`
