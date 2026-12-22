# PR: E3 đợt 3 — G-PART và G-ADMIN trên Light v4

Nhánh `integration/ui-batch3` → `main` · 23/12/2026 · Commit `c58cc65`, `863e675`, `docs(ui): close integration/ui-batch3, scenarios assigned to Tester`

Đợt 3 của E3 dựng lại hai nhóm màn bằng component trong `app/components/ui/`, CSS Modules và token của `app/styles/tokens.css`:

- G-PART: thư mục đối tác, yêu cầu, hồ sơ tổ chức, xác minh, lời mời.
- G-ADMIN: địa điểm, hàng đợi xác minh, cơ sở luật, thông báo tỉnh, mời đối tác.

Mọi chữ hiển thị đều đi qua `lib/i18n` (vi và en). Route, field, `next=` và logic dữ liệu giữ nguyên. Không màn nào tràn ngang ở 360 px. Đợt này không sửa `lib/` (ngoài từ điển i18n), `app/api/`, `supabase/`, `data/`, `docs/spec/` hay `docs/screens/`, và không sửa test cũ. Test duy nhất được sửa là test SC-35 do chính agent viết trong đợt này, có Nam Tran duyệt (mục 2).

**Chưa kịch bản trình duyệt nào được chạy bằng tài khoản thật.** Các kịch bản đó đã giao cho Tester trong `docs/test/tester-backlog.md` (E3-96 … E3-142).

## 1. Màn đã làm

| Nhóm | Commit | Màn | Ảnh chụp (`tests/visual/__screenshots__/`, 4 bề rộng) |
|---|---|---|---|
| G-PART | `c58cc65` | SC-19 Thư mục đối tác, SC-20 Hồ sơ đối tác, SC-23 Gửi yêu cầu, `/requests` (mẫu bảng SC-36), SC-25 Chi tiết yêu cầu, SC-21 Tổ chức của tôi, SC-22 Xác minh, `/invitations/partner/[code]`; `project=` trên `/locations`, `/partners`, `/requests` | 50 ảnh `part-*` |
| G-ADMIN | `863e675` | SC-35 Quản lý địa điểm, SC-36 Hàng đợi xác minh, SC-37 Cơ sở luật, `/admin/notices`, `/admin/partners/invite`; tất cả trong `ui/workspace-shell` với admin-nav dùng chung với M10 (X-06) | 36 ảnh `admin-*` |

Checklist và kết quả từng màn: `docs/design/groups/part.md` (36 mục), `docs/design/groups/admin.md` (26 mục).

File mới dùng chung:

- `app/components/ui/hidden-field.js`: giá trị ẩn cho form GET, để mang `project=` mà không cần `<input>` thô ngoài `ui/`.
- `app/admin/staff.module.css`: CSS chung của năm màn quản trị.

`ui/notice` có thêm một dòng CSS: nút trong thông báo không rộng hơn thông báo. Ảnh M10 không đổi.

Ràng buộc riêng đã giữ:

- **G-PART, ba lớp hồ sơ (SC-20)**:
  - khách thấy lớp công khai;
  - thành viên thấy thêm lớp thành viên;
  - lớp riêng khoá tới khi yêu cầu `accepted` **và** đủ hai NDA (ảnh `part-sc20-guest`, `part-sc20-accepted`).
- **SC-20 còn có**: *What VFDA checked* kèm điều VFDA không kiểm; *VFDA Verified* kèm tháng; *not legal advice* cạnh huy hiệu Điều 13.
- **SC-25**:
  - năm bước;
  - trạng thái cuối hiện thông báo, không còn thao tác (ảnh `part-sc25-withdrawn`);
  - tin nhắn chỉ đọc, không sửa, không xoá.
- **SC-21**: có bản chờ duyệt thì hiện *Waiting for VFDA review*.
- **SC-22**: chỉ PDF, ≤ 25 MB.
- **`project=`**:
  - `/locations`, `/partners`, `/requests` hiện thanh dự án khi có `project=`;
  - `project=` được giữ qua `next=` khi đăng nhập và khi đi tiếp sang yêu cầu;
  - không sửa `lib/` hay API (build-log §3 dòng 103, đóng dòng 97).
- **G-ADMIN, admin-nav**: chỉ có mục có route thật, đúng vai.
- **SC-35**:
  - đủ 20 trường;
  - *Publish* tắt kèm lý do khi liên hệ chưa xác minh (ảnh `admin-sc35-editor-blocked`);
  - gỡ đăng không xoá (ảnh `admin-sc35-unpublish-dialog`).
- **SC-37**:
  - chỉ `vfda_legal` ký hoặc gỡ;
  - admin chỉ đọc, và khi bị từ chối có thông báo rõ (ảnh `admin-sc37-admin-readonly`);
  - thiếu citation thì chặn ký và đánh dấu ô.
- **Hộp thoại**: mọi hộp thoại dùng `ui/dialog`. `window.confirm` của SC-37 đã bỏ.

Sửa trên đường đi:

- SC-35 gọi lại danh sách không dừng (build-log §3 dòng 104). Đã sửa trong trang; gốc lỗi ở `useT()` trong `lib/`, thuộc phần việc của người phụ trách SYS.
- Bảng lời mời tràn ở 360 và 390 px; email nay xuống dòng.
- Huy hiệu Điều 13 tràn SC-20 ở 360 px; nay xuống dòng.
- Các ô tháng của SC-35 bị ép trong 12 cột; nay xuống dòng.

## 2. Kết quả lệnh (23/12/2026, máy của Nam Tran, macOS)

| Lệnh | Kết quả |
|---|---|
| `npm test` | 1394 test: **1391 pass, 0 fail, 3 skipped** (các ca PGlite khi không có `M10_PGLITE`) |
| `npm run build` | OK |
| `npm run build:ci-check` | OK |
| `npm run check:i18n` | OK: `vi.json` và `en.json` đầy đủ |
| `npm run check:ui` | OK: số hiện tại bằng baseline (bảng mục 3) |
| `npm run test:visual` | **330 passed, 0 failed, 6 skipped** (6,5 phút, chạy một mình sau `next build`, font Inter tải được). 6 test bỏ qua là test menu gập: menu dưới 768 px không chạy ở bề rộng ≥ 768 và ngược lại |
| `uv run tools/start_feature.py --check` | OK cho 007-m4, 002-m3-publish, 008-m2 và 010-m10; feature đang dùng đã trả về 010 |
| `python3 tools/build_supabase.py --check` | OK |
| `python3 data/seed/check_seed.py` | PASS |
| `python3 data/schema/load_check.py` | SQLite PASS: 50 bảng, 463 dòng |
| Đo thời gian (M4 T062, offline) | `next start` của một bản build không có Supabase URL (node:sqlite + seed), mỗi API 10 lần: `GET /api/partners` tối đa 2,5 ms, `GET /api/partners/benxua` tối đa 3,6 ms, đều 200. Mục tiêu dưới 1 giây đạt. Trên `cinematch-dev` chưa đo |
| `git diff --stat main -- lib app/api supabase data docs/spec docs/screens` | Không trống, nhưng chỉ có `lib/i18n/en.json` và `lib/i18n/vi.json`, mỗi file +46 dòng, chỉ thêm (46 khoá mới của hai nhóm). Luật "chữ qua lib/i18n" bắt buộc phải có các khoá này. `app/api/`, `supabase/`, `data/`, `docs/spec/`, `docs/screens/` không đổi. Ngoài danh sách đó, đợt 3 thêm `tests/rls/m4-member-rls.test.js` (T057, được phép; chưa chạy vì cần online) |

**Lần chạy `test:visual` đầu tiên có 1 test đỏ:** `admin-sc35-unpublish-dialog` ở 390 px.

- **Nguyên nhân:** test do agent viết bấm *Gỡ đăng* trước khi bộ lọc *Đã đăng* tải xong danh sách. Phần trang phía sau hộp thoại vì thế thay đổi giữa các lần chạy: ở 390 px đỏ 2 trên 3 lần. Ảnh mẫu 390 px đã được chụp ở một trạng thái tạm như thế.
- **Sửa (Nam Tran duyệt):** test chờ phản hồi `GET /api/admin/locations?status=published` và `aria-pressed`, đưa trang về đầu, rồi mới bấm. Chỉ ghi lại một ảnh: `admin-sc35-unpublish-dialog-w390.png`.
- **Kiểm tra lại:** SC-35 đạt 20/20 (5 lần × 4 bề rộng); toàn bộ bộ test đạt như bảng trên. Bài học ghi ở build-log §4.

## 3. `check:ui` trước và sau

| Luật | Trước nhánh (cuối đợt 2) | Cuối nhánh |
|---|---|---|
| U1 màu thô | 198 | **0** |
| U2 style inline (ngoài width) | 422 | **3** |
| U3 | 0 | 0 |
| U4 font-family | 1 | **0** |
| U5 control thô ngoài `ui/` | 121 | **2** |

`docs/design/ui-baseline.json` = {U1 0, U2 3, U3 0, U4 0, U5 2}. Lần chạy `check-ui --update` khi đóng nhánh cho đúng các số này, nên file không đổi.

Còn lại 3 file, đều ngoài hai nhóm:

- `app/pre-check/precheck-form.js`: U5 1;
- `app/start/router-form.js`: U5 1;
- `app/projects/[id]/provinces/[noticeId]/print/page.js`: U2 3.

## 4. Task đã đóng

- **M4 T057** [X] (commit `c58cc65`): test RLS chỉ dùng fixture thành viên, trong file mới `tests/rls/m4-member-rls.test.js`; `rls.test.js` không đổi. `npm run test:rls` sẽ chạy cả hai file, nhưng chưa chạy vì cần online (Nam Tran, cùng T060, E3-131).
- **M4 T001** [X]: chạy baseline ngày 23/12/2026 trên nhánh này, tất cả đạt. Kết quả ghi ở quickstart §Results, mục *Baseline and offline checks — 23/12/2026*. Baseline trước khi sửa M4 chưa từng được ghi (build-log Entry 15).

Các task chỉ cần lệnh nhưng còn phần online thì để mở. Phần offline đã chạy, đạt, và đã ghi vào quickstart §Results:

- **M4 T062**: mọi lệnh offline đạt, kể cả phần đo thời gian. Còn `npm run test:rls` và `npm run check:supabase` (Nam Tran).
- **M3 T030**: macOS chạy lại ngày 23/12/2026, đạt (quickstart §5). Phần Windows giao Tester.

Task của đợt 1 và đợt 2 đã giao Tester khi đóng các nhánh đó. Riêng SYS T069 (cần `check:supabase`, online) và T070 vẫn mở.

## 5. Task giao Tester (ghi *assigned to Tester* trong `tasks.md`)

| Task | Việc | Kịch bản |
|---|---|---|
| M4 T023 | quickstart Slice 1 bước 1–5 (tìm đối tác, SC-001) | E3-110 … E3-114 |
| M4 T054 | quickstart Slice 2 bước 1–7 (yêu cầu tới xác nhận, lớp riêng trước và sau NDA) | E3-115 … E3-120 |
| M4 T046 | quickstart Slice 3 bước 1–7 (VFDA Verified). E3-126 do Nam Tran chạy trong terminal | E3-121 … E3-127 |
| M4 T034 | quickstart Slice 4 bước 1–2 (lời mời). Bước 3 không chạy online | E3-128 … E3-129 |
| M4 T060 | Slice 2 bước 4 (E3-118), SC-003, `npm run test:rls` (Nam Tran), rồi **cuối cùng** vô hiệu hoá Bến Xưa và `--reset` | E3-118, E3-130 … E3-132 |
| M4 T061 | SC-21 và SC-22 với vai đối tác ở 360 px | E3-133 |
| M3 T030 | phần Windows: §1, §4, §2 kịch bản 1–12, §3 SC-35 | E3-134 … E3-136 |
| M2 T023 | quickstart Slice 1 bước 1–6 (Ban Pháp chế ký luật; admin bị 403) | E3-137 … E3-142 |
| Màn của đợt (G-PART, G-ADMIN) | đăng nhập thật, điện thoại, bàn phím, các vai mock không có | E3-96 … E3-109 |

**Thứ tự chạy:** E3-132 (vô hiệu hoá Bến Xưa) chạy sau cùng, sau E3-131 (`npm run test:rls`). Ngay sau đó Nam Tran chạy `node scripts/seed-supabase.mjs --reset`, trước mọi test online khác. Email lời mời chỉ gửi tới hộp thư thử.

## 6. Conflicts mới

Không có. Các việc còn mở ghi ở build-log §3:

- dòng 101: chưa xuất PNG cho frame Figma nào của SC-19 … SC-23, SC-25, SC-35 … SC-37;
- dòng 102: mock offline không có vai đối tác, thành viên hay `vfda_legal` mang user id. Các trạng thái đó do Tester kiểm;
- dòng 104: `useT()` trong `lib/i18n/client.js` trả hàm mới ở mỗi lần render. Đã chặn ở SC-35; gốc lỗi thuộc phần việc của người phụ trách SYS.

## 7. Ảnh chính

Mọi ảnh nằm trong `tests/visual/__screenshots__/`.

- SC-19 khách, 360 px: `part-sc19-guest-w360.png`
- SC-19 trong không gian dự án: `part-sc19-project-w1440.png`
- SC-20 khách, lớp 2–3 khoá: `part-sc20-guest-w1440.png`
- SC-20, accepted và đủ hai NDA, lớp riêng mở: `part-sc20-accepted-w1440.png`
- SC-25 accepted: `part-sc25-accepted-w1440.png`
- SC-25 withdrawn, trạng thái cuối: `part-sc25-withdrawn-w390.png`
- `/locations?project=`: `part-locations-project-w1440.png`
- SC-35, *Publish* tắt kèm lý do: `admin-sc35-editor-blocked-w1440.png` và `admin-sc35-editor-blocked-w360.png`
- SC-35, hộp thoại gỡ đăng: `admin-sc35-unpublish-dialog-w390.png`
- SC-36: `admin-sc36-default-w1440.png`
- SC-37, admin chỉ đọc: `admin-sc37-admin-readonly-w390.png`
- Mời đối tác, 360 px: `admin-invite-default-w360.png`
