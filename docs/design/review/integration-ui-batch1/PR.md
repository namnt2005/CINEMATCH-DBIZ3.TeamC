# PR: E3 đợt 1 — G-AUTH, G-PUB, G-LOC trên Light v4

Nhánh `integration/ui-batch1` → `main` · 22/12/2026 · Commit `8923453` … `docs(ui): close integration/ui-batch1, scenarios assigned to Tester`

Đợt 1 của E3 dựng lại các màn công khai và màn tài khoản bằng component trong `app/components/ui/` và token của `app/styles/tokens.css`. Mọi chữ hiển thị đều đi qua `lib/i18n` (vi và en). Field, route, `next=`, `project=`, `segment=` và `docCode` giữ nguyên. Không màn nào tràn ngang ở 360 px, và focus luôn nhìn thấy được. Đợt này không sửa `lib/` (ngoài từ điển i18n), `app/api/`, `supabase/`, `data/`, `docs/spec/` hay `docs/screens/`. **Chưa kịch bản trình duyệt nào được chạy.** Các kịch bản đó đã giao cho Tester trong `docs/test/tester-backlog.md` (E3-01 … E3-45).

## 1. Màn đã làm

| Nhóm | Commit | Màn | Ảnh chụp (`tests/visual/__screenshots__/`) |
|---|---|---|---|
| G-AUTH | `0f9964c` | SC-04 Đăng ký, SC-05 Đăng nhập, SC-06 Quên mật khẩu, SC-07 Đặt lại mật khẩu, SC-08 Tài khoản, SC-09 Thông báo | 48 ảnh `auth-*` |
| G-PUB | `fb07eb3`, `5188e20` | SC-01 Trang chủ, SC-02 Phân loại, SC-03 Kiểm tra thử, SC-48 Kết quả kiểm tra, SC-30 Thư viện quy định, SC-31 Chi tiết quy định, SC-42 Quyền riêng tư, SC-43 Điều khoản, `/legal/nda` | 92 ảnh `pub-*`, cùng `landing-*`, `menu-open-*`, `footer-*` chụp lại |
| G-LOC | `67e71fa` | SC-14 Tìm địa điểm, SC-15 Ghép theo cảnh (trạng thái 01–08), SC-16 Chi tiết địa điểm (khách, thành viên, chờ duyệt, bị từ chối, lỗi tải liên hệ, không có toạ độ) | 67 ảnh `loc-*` |

Component mới: `ui/choice-chip`. `ui/location-card` có thêm `subtitle`, `placeholder`, `actions` (tên kẹp 2 dòng, có `title`). Checklist từng màn nằm trong `docs/design/groups/G-AUTH.md`, `G-PUB.md`, `G-LOC.md`.

Các thay đổi đã được Nam Tran duyệt (22/12/2026, commit `5188e20`):

- **X-01**: sửa test cũ SR-012 / D2 trong `tests/unit/landing-page.test.js`. Test mới thấy ĐỎ trước khi sửa dữ liệu. Bốn mục trên trang chủ dẫn tới `/pre-check`, `/locations/match`, `/partners`, `/projects`, và không còn chữ *soon*.
- **SC-16**: bỏ `loading.js` để trang không tồn tại vẫn trả mã 404 (build-log §3 dòng 94).
- **Xoá `app/components/auth/styles.js`**: không còn import nào trỏ tới file này.
- **SC-15**: tương tác *đổi tiêu chí* và nút *Change* được HOÃN, ghi là việc còn lại của M3 vì cần API trả danh mục (build-log §3 dòng 93). API không đổi.

## 2. Kết quả lệnh (22/12/2026, máy của Nam Tran, macOS)

| Lệnh | Kết quả |
|---|---|
| `npm test` | 1391 test: **1388 pass, 0 fail, 3 skipped** (các ca PGlite khi không có `M10_PGLITE`) |
| `npm run build` | OK (35 trang tĩnh) |
| `npm run build:ci-check` | OK ở lần chạy thứ hai: build thành công khi có Supabase URL và không có `SUPABASE_SECRET_KEY`, không Route Handler nào tĩnh. Lần đầu **đỏ** vì `next/font` không đọc được CSS font tải từ Google (`TypeError: Cannot read properties of null (reading '1')` trong `@next/font/dist/google/loader.js`). Đó là lỗi tải mạng: `npm run build` ngay trước đó đạt, và code không đổi giữa hai lần |
| `npm run check:i18n` | OK: `vi.json` và `en.json` đầy đủ |
| `npm run check:ui` | OK: số hiện tại bằng baseline (bảng mục 3) |
| `npm run test:visual` | **214 passed, 0 failed, 6 skipped** (4,6 phút) |
| `git diff --stat main -- lib app/api supabase data docs/spec docs/screens` | Không trống, nhưng chỉ có `lib/i18n/en.json` và `lib/i18n/vi.json`, mỗi file +18 dòng và chỉ thêm. Đó là 18 khoá mới: `auth.eyebrow`, `devui.variant.compact` và 16 khoá của G-LOC (`ui.filters.*`, `search.compare`, `search.shortlist`, `match.*`, `detail.*`). Luật "chữ qua lib/i18n" bắt buộc phải có các khoá này. `app/api/`, `supabase/`, `data/`, `docs/spec/`, `docs/screens/` không đổi |

Lần chạy `test:visual` đầu tiên của bước đóng nhánh chạy cùng lúc với `next build` và hết thời gian chờ ở nhiều test, vì hai việc cùng dùng `.next`. Lần đó đã bị dừng. Kết quả trong bảng trên là lần chạy lại một mình, sau khi build xong.

## 3. `check:ui` trước và sau

| Luật | Trước nhánh (baseline sau M10) | Sau G-PUB | Sau G-LOC | Sau khi xoá `auth/styles.js` (cuối) |
|---|---|---|---|---|
| U1 màu thô | 581 | 484 | 348 | **333** |
| U2 style inline (ngoài width) | 1082 | 868 | 767 | **767** |
| U3 | 0 | 0 | 0 | 0 |
| U4 font-family | 1 | 1 | 1 | 1 |
| U5 control thô ngoài `ui/` | 221 | 203 | 193 | **193** |

`docs/design/ui-baseline.json` = {U1 333, U2 767, U3 0, U4 1, U5 193}. Baseline chỉ giảm, và lần chạy cuối không giảm thêm, nên file không đổi trong commit đóng nhánh.

## 4. Task đã đóng

Bước đóng nhánh không đánh [X] thêm task nào, vì:

- **SYS T069**: các lệnh offline đã chạy và đạt (`npm test`, `npm run build`, `python3 tools/build_supabase.py --check`, `npm run check:i18n`, `uv run tools/start_feature.py --check`; feature đang mở là M10), và kết quả đã ghi vào `specs/003-sys-core/quickstart.md` §Results. Còn `npm run check:supabase` là lệnh online của Nam Tran, nên task chưa đánh [X].
- **SYS T070**: chưa xong. Build-log §3 mới ghi Open question 3, 5, 13 và 16 của `specs/003-sys-core/research.md`, chưa đủ 1–15. Task để mở. Không tự viết thêm các dòng đó.

## 5. Task giao Tester (ghi *assigned to Tester* trong `tasks.md`)

| Task | Việc | Kịch bản |
|---|---|---|
| SYS T065 | quickstart Slice 3 bước 2–7 (ngôn ngữ, thông báo, gửi email, xoá tài khoản, điều khoản) | E3-13 … E3-18 |
| M1 T018 | quickstart Slice 1 bước 2–10 ở 1280 và 360 px, sau khi Nam Tran reseed | E3-19 … E3-27 |
| M1 T023 | quickstart Slice 2 bước 1–4 (chọn lại phân khúc) | E3-28 … E3-31 |
| M2 T043 | quickstart Slice 2 bước 1–8 (kiểm tra thử không cần tài khoản) | E3-32 … E3-39 |
| M2 T077 | US-5, đọc quy định không cần tài khoản. Quickstart chưa có slice 5, nên kịch bản lấy theo *Independent Test* của US-5 | E3-40, E3-41 |
| M3 T042 | (a)–(d) trên macOS và Windows | E3-42 … E3-45 |
| Màn của đợt (G-AUTH, G-PUB, G-LOC) | điện thoại thật khoảng 360 px, chỉ dùng bàn phím, hai ngôn ngữ | E3-07 … E3-12 |
| Trạng thái không chụp được offline | SC-48 *Check unavailable*, SC-42/43 *accepted earlier version*, SC-16 chờ duyệt, bị từ chối, lỗi tải liên hệ, không có toạ độ | E3-01 … E3-06 |

Kịch bản E3-19 ghi rõ bước 2 của quickstart M1 đã cũ. Theo X-01 và X-02, trang chủ có bốn mục chạy thật và được phép có logo CINEMATCH, nhưng không có tên hay logo VFDA.

## 6. Conflicts mới

Không có. Các việc còn mở đã được ghi:

- build-log §3:
  - dòng 90: phần X-01 đã đóng ở dòng 92;
  - dòng 91;
  - dòng 93: SC-15 cần API trả danh mục;
- tester-backlog E3-01 … E3-45.

## 7. Ảnh chính

Mọi ảnh nằm trong `tests/visual/__screenshots__/`.

- SC-01: `landing-w1440.png`
- SC-04: `auth-sc04-default-w1440.png`
- SC-48: `pub-sc48-findings-w1440.png`
- SC-30 ở 360 px: `pub-sc30-default-w360.png`
- SC-02, kết quả C ở 390 px: `pub-sc02-result-c-w390.png`
- SC-14: `loc-sc14-default-w1440.png`
- SC-15, trạng thái 08: `loc-sc15-08-edited-w1440.png`
- SC-16, khách ở 390 px: `loc-sc16-guest-w390.png`
