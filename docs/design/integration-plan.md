# CINEMATCH — Kế hoạch tích hợp giao diện Light v4

Trạng thái: **bản đề xuất, chưa sửa code**. Ngày 20/12/2026. Nhánh hiện tại khi viết: `nam/precheck-fixes`.

Nguồn đã đọc:
- `AGENTS.md`; `docs/design/handoff/` (hướng dẫn tích hợp, `03-Man-hinh.csv`, `integration-map.json`, `FRONTEND_INTEGRATION.txt`, `design-system-state-light-v4.json`, `FINAL_AUDIT_2026-11-28.json`);
- `docs/design/figma-tokens.md` (đọc từ Figma ngày 20/12/2026);
- `docs/design/figma/index.md` (danh sách 390 frame SC) và 7 ảnh PNG;
- `app/` (42 page, các component), `lib/i18n/*.json`, các test đọc mã nguồn trong `tests/unit/`.

Figma MCP đang bị giới hạn lượt gọi (gói Starter). Vì vậy kế hoạch **không mở thêm frame nào**. Chi tiết kích thước của từng frame nằm ngoài `figma-tokens.md` và 7 ảnh được ghi **CẦN XÁC NHẬN**. Khi dựng màn, mở frame theo link trong `docs/design/figma/index.md`.

Ràng buộc áp cho mọi bước (theo yêu cầu):

| Mã | Ràng buộc |
|---|---|
| L1 | Không sửa `lib/`, `app/api/`, `supabase/`, `data/`, `docs/spec/`, `docs/screens/` |
| L2 | Giữ nguyên tên field, route, và các tham số `next=`, `project=`, `segment=`, `docCode` |
| L3 | Mọi chữ hiển thị đi qua `lib/i18n` (`vi.json` và `en.json` cùng khoá, `npm run check:i18n` đạt) |
| L4 | Màn hình chỉ dùng token (`app/styles/tokens.css`) và component trong `app/components/ui/` |
| L5 | Trạng thái (đang tải, rỗng, lỗi, thành công, quyền) lấy từ dữ liệu và phản hồi thật, không giả lập trong giao diện |

---

## 1. Token

Mọi token khai báo một lần trong `app/styles/tokens.css` dưới dạng biến CSS. Cột *Nguồn* là tên biến hoặc style trong Figma (xem `docs/design/figma-tokens.md`).

### 1.1 Màu

| Biến CSS | Giá trị | Nguồn Figma | Vai trò (khung quy chuẩn `52:1919`) |
|---|---|---|---|
| `--color-ivory` | `#FAF8F4` | `color/ivory` | Nền trang |
| `--color-paper` | `#FFFFFF` | `color/paper` | Thẻ, ô nhập, bộ lọc |
| `--color-navy` | `#0C3044` | `color/navy` | Tiêu đề, tên, chữ trên nút vàng |
| `--color-body` | `#344B58` | `color/body` | Nội dung đọc chính |
| `--color-muted` | `#5D6B72` | `color/muted` | Tỉnh, ngày, nội dung phụ |
| `--color-border` | `#DDDCD4` | `color/border` (Light v4) | Viền, đường phân cách |
| `--color-teal` | `#147A74` | `color/teal` | Liên kết, focus, mục đang chọn |
| `--color-gold` | `#E9B95F` | `color/gold` | CTA chính, nét nhấn |
| `--color-sage` | `#EAF2EC` | `color/sage` | Nền xác minh, khối thông tin nhẹ |
| `--color-sand` | `#F4EDDF` | `color/sand` | Nền footer, ghi chú nhẹ, trạng thái tắt |
| `--color-success` | `#176D4D` | `color/success` | Xác minh, thành công |
| `--color-warning` | `#875A0C` | `color/warning` | Cảnh báo |
| `--color-danger` | `#AD3F3E` | `color/danger` | Lỗi, hành động nguy hiểm |

Các màu sau **CẦN XÁC NHẬN**, vì Figma không có biến cho chúng:
- nền nhạt cho thông báo thành công, cảnh báo và lỗi (code hiện dùng `#f0fdf4`, `#fffbeb`, `#fef2f2`);
- màu viền của ô nhập khi có lỗi (đề xuất `--color-danger`);
- màu lớp phủ sau hộp thoại;
- màu chữ trên nền tối (ví dụ logo đảo màu dùng `color/ivory`).

Ba collection cũ (*Screens v1*, *Editorial v3*) không dùng. Riêng `color/border` ở hai collection cũ là `#D9DFDD`, khác Light v4.

### 1.2 Font

| Biến CSS | Giá trị | Nguồn Figma |
|---|---|---|
| `--font-serif` (tiêu đề) | Noto Serif, Bold 700 | text style `CINEMATCH / Light v4 / serif/bold/*` |
| `--font-sans` (thân bài, điều khiển) | Inter, Regular 400 và Bold 700 | text style `CINEMATCH / Light v4 / sans/*` |

Nạp bằng `next/font/google`: `Inter` và `Noto_Serif`, `subsets: ['latin', 'vietnamese']`, `weight: ['400', '700']` (Noto Serif chỉ cần `700`), `display: 'swap'`, và `variable` gán cho `--font-sans` và `--font-serif`. Figma không dùng độ đậm nào khác 400 và 700.

### 1.3 Cỡ chữ, độ đậm, giãn dòng

Giãn dòng: serif **1.25**, sans **1.5** (theo mọi style Light v4). Letter-spacing 0.

| Biến CSS | 1440 | 768 | 390 | Font, độ đậm | Nguồn |
|---|---|---|---|---|---|
| `--fs-page-title` | 44 | 36 | 30 | serif 700 | `serif/bold/44`, `/36`, `/30`; khung `52:1976` |
| `--fs-section-title` | 24 | 24 | 24 | serif 700 | `serif/bold/24`; khung `52:1979` |
| `--fs-card-title` | 22 | 22 | 22 | serif 700 | `serif/bold/22` (Location Card, Metadata Card, Contact Gate) |
| `--fs-body` | 16 | 15 | 15 | sans 400 | `sans/regular/16`, `/15`; khung `52:1982` |
| `--fs-control` | 14 | 14 | 14 | sans 400 (ô nhập, điều hướng); 700 (nút) | `sans/regular/14`, `sans/bold/14`; khung `52:1985` |
| `--fs-small` | 13 | 13 | 13 | sans 400 | `sans/regular/13`; khung `52:1988` |
| `--fs-caption` | 12 | 12 | 12 | sans 400; 700 cho badge | `sans/regular/12`, `sans/bold/12`; khung `52:1991` |
| `--fs-micro` | 11 | 11 | 11 | sans 700 (nhãn) | `sans/bold/11` |

Các cỡ sau **CẦN XÁC NHẬN**:
- Cỡ chữ ở **360**: Figma có frame 360 nhưng khung quy chuẩn chỉ nêu desktop, tablet và mobile. Đề xuất dùng như 390.
- Các style 18, 20, 26, 28, 32, 38, 40, 42 có trong file nhưng khung quy chuẩn không gán vai trò. Chỉ dùng khi frame của màn dùng chúng.
- Cỡ của số lớn trên Journey Step là `serif/bold/36`, dùng riêng cho component đó.

### 1.4 Khoảng cách, bo góc, đổ bóng

| Biến CSS | Giá trị | Nguồn Figma |
|---|---|---|
| `--space-0` … `--space-80` | 0, 4, 8, 12, 16, 20, 24, 32, 48, 64, 80 px | `dimension/0` … `dimension/80` |
| `--radius-control` | 8 px | `dimension/8` (nút, ô nhập, dropdown, Uncertainty Item) |
| `--radius-card` | 12 px | `dimension/12` (thẻ, badge, gallery, contact gate) |
| `--radius-panel` | 16 px | `dimension/16`, theo khung `52:2009`. **CẦN XÁC NHẬN**: không component nào trong 14 bộ dùng giá trị này |
| `--shadow-soft` | `0 5px 18px rgba(13, 38, 46, 0.06)` | effect style `CINEMATCH / Light v4 / Soft elevation` |
| `--border-width` | 1 px | khung `54:2492` (*Panel paper + viền border 1 px*) |
| `--icon-stroke` | 1.6 px, màu `--color-navy` | stroke thô trong component Icon (**không gắn biến**) |

Nhịp dọc theo khung `52:2004`: 24 giữa khối nhỏ, 32 giữa cụm, 48 giữa section ở mobile, 64 giữa section ở desktop.

Panel: khung `54:2492` ghi *đệm 20 px ở desktop*. Đệm của panel ở 768 và 390 **CẦN XÁC NHẬN** (câu trong Figma bị cắt ở metadata).

Các giá trị sau **CẦN XÁC NHẬN**:
- Vòng focus: Figma vẽ bằng stroke `color/teal` và biến thể Focus rộng hơn 4 px, nhưng không ghi độ dày. Đề xuất `outline: 2px solid var(--color-teal); outline-offset: 2px`.
- Thời gian chuyển động: Figma không có.
- Thứ tự lớp (z-index) của header, menu và hộp thoại: Figma không có.

### 1.5 Điểm ngắt và lưới

| Bề rộng | Cột | Lề | Gutter | Vùng nội dung | Nguồn |
|---|---|---|---|---|---|
| 1440 | 12 | 80 | 24 | 1280 | khung `52:2012` |
| 768 | 8 | 32 | 24 | 704 | khung `52:2015` |
| 390 | 4 | 16 | 16 | 358 | khung `52:2018` |
| 360 | **CẦN XÁC NHẬN** (đề xuất 4 / 16 / 16 / 328) | | | | có frame 360, không có quy định lưới |

Media query đề xuất (biến CSS không dùng được trong `@media`, nên giá trị ghi trong ghi chú của `tokens.css`):
- mobile: < 768;
- tablet: 768–1279;
- desktop: ≥ 1280.

Hai điểm **CẦN XÁC NHẬN**:
- Bố cục desktop bắt đầu từ bề rộng nào. Figma chỉ vẽ 1440, giữa 768 và 1440 không có frame.
- Bề rộng nội dung tối đa: 1280 theo Figma, 1200 theo tài liệu bàn giao. Xem **X-04** ở mục 6.

Chiều cao header: 88 ở 1440 (`Header Device=Desktop`); 80 ở 768 và 390 (*Responsive Header*); 128 ở header của người đã đăng nhập (*Web-aligned shell*); 72 ở *Workspace Header* 390 và 360. Header dùng chiều cao nào trên trang nào **CẦN XÁC NHẬN**.

---

## 2. Bộ component `app/components/ui/`

Quy ước:
- Mỗi component là một file `kebab-case.js` cộng một `kebab-case.module.css`.
- Component không chứa chữ cố định: nhãn đến từ props, và trang gọi `t()`.
- Biến thể Figma được ánh xạ thành prop enum.
- Không component nào gọi `lib/db` hoặc API.

### 2.1 Mười bốn component set trong thư viện

| Figma (node) | File | Props, biến thể | Token chính |
|---|---|---|---|
| Button (`19:2072`) | `ui/button.js` | `variant`: `primary` \| `secondary` \| `outline`; `size`: `regular` \| `small`; `disabled`; `icon` (tên Icon, tuỳ chọn); `href` (khi là `<a>`); `type`. Hover và Focus làm bằng CSS `:hover` và `:focus-visible`, không làm prop | `--color-gold` / `--color-sage` / `--color-paper` + `--color-border`; tắt: `--color-sand`, chữ `--color-muted`; `--radius-control`; hover `--shadow-soft`; chữ `sans/bold/14` màu navy; cao 48 |
| Search Field (`19:2073`) | `ui/search-field.js` | `value`, `onChange`, `placeholder`, `label` (ẩn bằng mắt nhưng đọc được), `disabled`; trạng thái Filled suy ra từ `value` | `--color-paper`, viền `--color-border` (focus `--color-teal`), tắt `--color-sand`; đệm 0/16; gap 12; `sans/regular/14` |
| Filter Dropdown (`19:2074`) | `ui/filter-dropdown.js` | `label`, `options[{value,label}]`, `value`, `onChange`, `disabled`. Dùng `<select>` gốc hoặc listbox (**CẦN XÁC NHẬN**: Figma vẽ danh sách mở 184 px, cách làm phải giữ được bàn phím) | 280 × 48; `--radius-control`; `sans/bold/14`, `sans/regular/13` |
| Status Badge (`19:2075`) | `ui/status-badge.js` | `status`: `open` \| `survey_in_progress` \| `paused`, khớp `location.availability` trong schema M3; `label` | nền `--color-sage` / `--color-sand`; chữ và chấm `--color-success` / `--color-warning` / `--color-danger`; `--radius-card`; `sans/bold/12`; cao 28 |
| Location Card (`19:2076`) | `ui/location-card.js` | `density`: `default` \| `selected` \| `compact`; `name`, `province`, `reasons[]`, `missing[]`, `score`, `href`, `image` (từ dữ liệu); bản 768 và 390 theo *Responsive Location Card* (`21:16978`) | `--color-paper`, viền `--color-border` (chọn: `--color-teal`); `--shadow-soft`; `--radius-card`; `serif/bold/22` + 6 style sans |
| Metadata Card (`19:2077`) | `ui/metadata-card.js` | `title`, `rows[{label,value}]`, `verification`, `data`: `missing` \| `available` (suy ra khi mọi `value` rỗng) | 400 rộng; đệm 24; gap 12; `--radius-card`; `serif/bold/22`, `sans/regular/12`, `/11` |
| Image Gallery (`19:2078`) | `ui/image-gallery.js` | `photos[]` (rỗng → `empty`, 1 → `single`, nhiều → `multiple`), `emptyTitle`, `emptyText`; bản 768 và 390 theo `21:16979` | nền `--color-sand`, viền `--color-border`; `--radius-card`; `serif/bold/24`, `sans/regular/14` |
| Contact Gate (`19:2079`) | `ui/contact-gate.js` | `access`: `guest` \| `member` \| `pending` \| `denied` (lấy từ phản hồi API liên hệ, L5); `children` cho nội dung liên hệ; bản 768 và 390 theo `21:16980` | guest nền `--color-sage`, còn lại `--color-paper`; đệm 24; gap 16; `--radius-card` |
| Uncertainty Item (`19:2080`) | `ui/uncertainty-item.js` | `number`, `question`, `availability`: `live` \| `soon`, `entryLabel`, `href` (chỉ khi `live`) | `live`: nền `--color-sage`; `soon`: `--color-paper`; `--radius-control`; đệm 16 |
| Journey Step (`19:2081`) | `ui/journey-step.js` | `number`, `title`, `body` | `--color-paper`, viền; số `--color-gold` `serif/bold/36`; `sans/bold/16`, `sans/regular/13` |
| Header (`19:2082`) | `ui/header.js` (khung) + `app/components/site-header.js` (logic giữ nguyên) | `device` theo CSS (không làm prop); vai trò `guest` \| `member` \| `partner` \| `staff` \| `legal` \| `admin` theo *Web-aligned shell* (`107:15102`); menu thu gọn ở < 768 (*Navigation / Mobile menus*) | nền `--color-ivory`; cao xem mục 1.5 |
| Footer (`19:2083`) | `ui/footer.js` + `app/components/site-footer.js` | `variant`: `site` \| `landing` (theo `footerTextKey`, giữ quy tắc Clarifications Q3) | nền `--color-sand` |
| Icon (`19:2070`) | `ui/icon.js` | `name`: `photo` \| `search` \| `chevron` \| `arrow` \| `lock` \| `map` \| `check` \| `film`; `size` 24; `label` (có thì `role="img"`, không thì `aria-hidden`) | stroke 1.6 `--color-navy` |
| Logo (`19:2071`) | `ui/logo.js` | `layout`: `full` \| `mark` \| `full-inverse` \| `mark-inverse`; tài sản trong `public/brand/` | xem **X-02** (logo trên trang chủ) |

Biểu tượng mà màn cần nhưng thư viện chưa có: chuông, người dùng, tải lên, tải xuống, đóng, menu, liên kết ngoài, cảnh báo. **CẦN XÁC NHẬN** từ thiết kế, không tự vẽ.

### 2.2 Mẫu lặp lại trong frame nhưng chưa có trong thư viện

Các mẫu này thấy được trong tên frame, trạng thái của frame, hoặc code hiện có. Kích thước lấy từ frame khi dựng (**CẦN XÁC NHẬN** từng cái), token lấy từ mục 1.

| File | Mục đích | Props | Thấy ở |
|---|---|---|---|
| `ui/text-field.js` | Ô nhập có nhãn, gợi ý, lỗi, bộ đếm | `label`, `name` (giữ tên field, L2), `type`, `value`, `hint`, `error`, `counter`, `required`, `describedBy` | SC-04 *Validation*, SC-05 *Email format error*, SC-07 *Password too short*, SC-03 bộ đếm |
| `ui/text-area.js` | Như trên, nhiều dòng | thêm `rows` | SC-03, SC-15, SC-28, SC-33 |
| `ui/checkbox.js`, `ui/radio-group.js`, `ui/select.js` | Lựa chọn trong biểu mẫu | `label`, `name`, `options`, `error` | SC-02, SC-04 (đồng ý điều khoản), SC-28 (đồng ý dịch vụ tính phí), SC-10 |
| `ui/form-row.js` | Bố cục nhãn, ô và lỗi; nhiều cột ở desktop | `columns` | SC-08, SC-13, SC-21, SC-35 |
| `ui/panel.js` | Hộp nền paper, viền 1 px, bo 12 | `as`, `tone`: `default` \| `sage` \| `sand`; `padding` | khung `54:2492`; mọi màn |
| `ui/notice.js` | Thông báo trong trang | `tone`: `info` \| `success` \| `warning` \| `danger`; `title`; `action`; `role` (`status` hoặc `alert`) | SC-08 *Saved*, *Save failed*; SC-12 *Readiness unavailable*; SC-48 *Check unavailable* |
| `ui/empty-state.js` | Trạng thái rỗng | `title`, `text`, `action` | SC-09 *All empty*, *Unread empty*; SC-14 *Empty*; SC-48 *No findings* |
| `ui/loading-state.js` | Đang tải (skeleton hoặc dòng chữ) | `label` (chữ cho trình đọc màn hình) | SC-09 *Loading*, SC-14 *Loading*, SC-16 *Loading* |
| `ui/error-state.js` | Lỗi có nút thử lại | `title`, `text`, `onRetry`, `retryLabel` | SC-09 *Retry*, SC-14 *Error*, SC-16 *Error*, SC-06 *Retry* |
| `ui/data-table.js` | Bảng danh sách; ở < 768 chuyển thành thẻ | `columns[{key,label}]`, `rows`, `caption`, `empty` | SC-35 đến SC-41, SC-30 |
| `ui/tabs.js` | Tab có `aria-selected` | `items[{id,label,count}]`, `value`, `onChange` (hoặc `href` để giữ URL) | SC-10 (giai đoạn), SC-09 (tất cả / chưa đọc), SC-36 |
| `ui/dialog.js` | Hộp xác nhận | `open`, `title`, `children`, `confirmLabel`, `cancelLabel`, `tone`; giữ focus bên trong, Esc để đóng, focus quay lại nút mở | SC-13 *Xác nhận lưu trữ*, SC-08 *Deactivation confirmation* |
| `ui/readiness-gauge.js` | Đồng hồ M0, 5 chỉ số và tổng | `label`, `value` (0–100 hoặc `null` = *chưa tính*), `nextStep`, `href` | SC-12 (`dashboard-view.js`) |
| `ui/project-nav.js` | Điều hướng dự án | `projectId`, `current`, `items` (giữ đúng các `href` hiện có, L2) | Figma *ProjectNav* (`85:24893`); code `app/projects/[id]/project-nav.js`; xem **X-05** |
| `ui/admin-nav.js` | Điều hướng quản trị | `current`, `items` theo vai trò | Figma *AdminNav* (`85:24894`); xem **X-06** |
| `ui/workspace-shell.js` | Header vùng làm việc + cột điều hướng | `nav`, `children` | Figma *Workspace Header* (`85:24891`), *AdminShell* (`85:24892`) |
| `ui/stepper.js` | Thanh theo dõi các bước | `steps[{label,state}]`, `current` | SC-25 (5 bước gửi → xem → nhận → NDA → xác nhận), SC-02 |
| `ui/timeline.js` | Dòng thời gian với mốc | `items[{date,label,state}]` | SC-29 |
| `ui/chip.js` | Thẻ gợi ý hoặc bộ lọc đã chọn | `label`, `selected`, `onRemove` | SC-03 (gợi ý), SC-14, SC-19 |
| `ui/badge.js` | Nhãn trạng thái chung (ngoài 3 trạng thái địa điểm) | `tone`: `neutral` \| `success` \| `warning` \| `danger` \| `info`; `label` | yêu cầu đối tác (7 trạng thái), tư vấn (3), địa điểm admin, ảnh, 4 trạng thái tài liệu SC-26 |
| `ui/file-input.js` | Chọn tệp; giữ luồng xin URL → PUT → ghi nhận ở trang | `accept`, `maxBytes`, `onSelect`, `error` | SC-26, SC-22, SC-28 (DOCX) |
| `ui/breadcrumb.js` | Đường dẫn trang | `items[{label,href}]` | SC-16 (khung `54:2464`), SC-31 |
| `ui/language-switch.js` | Nút VI \| EN | `locale`, `onChange` | header; `app/components/legal/language-chips.js` |
| `ui/page-header.js` | Tiêu đề trang, eyebrow, mô tả, hành động | `eyebrow`, `title`, `lead`, `actions` | mọi màn (eyebrow màu teal như SC-01) |
| `ui/skip-link.js` | Liên kết *bỏ qua tới nội dung* | `targetId`, `label` | yêu cầu tiếp cận bàn phím; khung `52:2023` (*tab bàn phím*) |

Các component hiện có được giữ logic và đổi giao diện sang `ui/`:
- `app/components/auth/*`;
- `app/components/legal/*`;
- `app/components/map/location-map.js` (giữ Leaflet, chỉ đổi khung);
- `app/pre-check/finding-card.js`.

---

## 3. Bảng 44 màn

Nhóm:
- **G-PUB**: công khai, không cần tài khoản;
- **G-AUTH**: tài khoản;
- **G-LOC**: địa điểm;
- **G-PROJ**: dự án;
- **G-PART**: đối tác và yêu cầu;
- **G-ADMIN**: quản trị.

*Khoá i18n mới* chỉ ghi khi trạng thái trong Figma chưa có khoá trong `lib/i18n`. Đã đối chiếu các trạng thái chính; các khoá khác dùng namespace ghi ở cột *File*. Mọi khoá mới phải thêm đủ cả `vi.json` và `en.json`. Khoá dùng chung cho mọi màn ở cuối bảng.

*Trạng thái cần dựng* lấy từ tên frame Figma (`index.md` mục 2). Khi Figma chỉ có *Default*, các trạng thái lấy từ Screen Spec của màn, và thiết kế cho chúng **CẦN XÁC NHẬN**.

| SC | Route | File | Nhóm | Component | Khoá i18n mới | Trạng thái cần dựng |
|---|---|---|---|---|---|---|
| SC-01 | `/` | `app/page.js`, `landing-content.js` | G-PUB | page-header, button, uncertainty-item, journey-step, panel | — (`landing.*`) | Default (live/soon theo dữ liệu, xem **X-01**) |
| SC-02 | `/start` | `app/start/page.js`, `router-form.js`, `router-view.js` | G-PUB | radio-group, button, panel, stepper, notice | — (`router.*`) | Default; kết quả A/B/C; không phân loại được |
| SC-03 | `/pre-check` | `app/pre-check/page.js`, `precheck-form.js` | G-PUB | text-area (bộ đếm), button, chip, panel, notice | — (`precheck.*`) | Default, Empty, Ready, Checking, Over limit, Error |
| SC-04 | `/signup` | `app/signup/page.js`, `components/auth/*` | G-AUTH | text-field, checkbox, button, notice | — (`signup.*`, `auth.*`, `login.link_expired.*`) | Default, Validation, Submitting, Success, Verification link expired |
| SC-05 | `/login` (giữ `next=`) | `app/login/page.js`, `components/auth/*` | G-AUTH | text-field, button, notice | — (`login.*`, `auth.*`) | Default, Email format error, Submitting, Error |
| SC-06 | `/forgot-password` | `forgot-form.js` | G-AUTH | text-field, button, notice | — (`forgot.*`) | Default, Sending, Sent, Retry |
| SC-07 | `/reset-password` | `reset-form.js` | G-AUTH | text-field, button, notice | — (`reset.*`) | Default, Password too short, Passwords do not match, Saving, Success, Link expired |
| SC-08 | `/account` | `account-form.js` | G-AUTH | form-row, text-field, select, button, notice, dialog | — (`account.*`) | Default, Edited (Save enabled), Saving, Saved, Save failed, Deactivation confirmation |
| SC-09 | `/notifications` | `notification-centre.js` | G-AUTH | tabs, panel, empty-state, loading-state, error-state | — (`notification.*`) | Default, Loading, All empty, Unread empty, Retry |
| SC-10 | `/projects` | `projects-client.js`, `projects-view.js` | G-PROJ | page-header, tabs, panel, button, empty-state | — (`projects.*`) | Default (list only); tabs giai đoạn (**X-13**) |
| SC-11 | `/projects?new=1` | `projects-client.js` | G-PROJ | panel, form-row, text-field, select, button, notice | — (`projects.*`) | Create project (panel trên SC-10) |
| SC-12 | `/projects/[id]` | `dashboard-client.js`, `dashboard-view.js` | G-PROJ | workspace-shell, project-nav, readiness-gauge, notice | — (`dashboard.*`) | Readiness available, No readiness data, Readiness unavailable; gauge *chưa tính* (D5) |
| SC-13 | `/projects/[id]/settings` | `settings-client.js`, `settings-view.js` | G-PROJ | workspace-shell, project-nav, form-row, data-table, dialog, badge | — (`settings.*`) | Owner editing, Editor, Viewer, Confirm archive, đã lưu trữ (chỉ đọc) |
| SC-14 | `/locations` | `app/locations/page.js`, `use-filter-state.js`, `card-styles.js` | G-LOC | search-field, filter-dropdown, location-card, chip, empty-state, loading-state, error-state | `ui.filters.open`, `ui.filters.close` (nút bộ lọc ở mobile; kiểm tra lại `search.*` trước khi thêm) | Default, Filters open (768, 390), Loading, Empty, Error |
| SC-15 | `/locations/match` | `match/match-view.js` | G-LOC | text-area, button, chip, panel, notice | `match.retry.title`, `match.retry.text`, `match.retry.button` (frame *05 Network retry*; hiện chỉ có `match.fallback.*`) | 01 Describe empty, 02 Describe sample, 03 Extracting, 04 Confirm criteria, 05 Network retry, 06 Fallback confirmation, 07 No understood attributes, 08 Edited criteria |
| SC-16 | `/locations/[slug]` | `[slug]/page.js`, `location-photo.js`, `interest-button.js`, `components/map/location-map.js` | G-LOC | breadcrumb, status-badge, image-gallery, metadata-card, contact-gate, button, notice | `detail.not_found.title`, `detail.not_found.text` (frame *NotFound*), `detail.contact.error` (frame *Contact fetch error*) | Default, Loading, Error, NotFound, Member, Pending, Denied, Contact fetch error, ảnh lỗi, có hoặc không toạ độ, các trạng thái dữ liệu mùa |
| SC-17 | `/locations/compare` (**chưa có page**) | — | G-LOC | location-card (compact), data-table, button | toàn bộ (`compare.*`), sau khi chốt phạm vi | Default (frame *N1 pending*, **X-12**) |
| SC-18 | `/provinces/[slug]` (**chưa có page**) | — | G-LOC | page-header, panel, data-table | toàn bộ (`province.*`), sau khi chốt phạm vi | Default (frame *N1 pending*, **X-12**) |
| SC-19 | `/partners` | `partners/page.js`, `directory-view.js` | G-PART | search-field, filter-dropdown, panel, badge, empty-state | `ui.filters.open`, `ui.filters.close` (dùng chung với SC-14) | Default, Bộ lọc mở (390) |
| SC-20 | `/partners/[slug]` | `[slug]/page.js`, `directory-view.js` | G-PART | page-header, panel, badge, button | — (`partners.*`) | Default; không tìm thấy (`partners.not_found`) |
| SC-21 | `/partners/me` | `me/org-form.js`, `partner-view.js` | G-PART | form-row, text-field, text-area, button, notice | — (`org.*`) | Default |
| SC-22 | `/partners/me/verify` | `me/verify/verify-form.js` | G-PART | file-input, form-row, button, notice, badge | — (`verification.*`) | Default |
| SC-23 | `/partners/[slug]/request` (giữ `project=`) | `request/request-form.js` | G-PART | form-row, select, text-area, button, notice | — (`requests.*`) | Default |
| SC-24 | `/requests` (giữ `project=`) | `app/requests/page.js`, `request-view.js` | G-PART | data-table, badge, tabs, empty-state | — (`requests.*`) | **Không có frame** (**X-07**) |
| SC-25 | `/requests/[id]` | `[id]/request-client.js` | G-PART | stepper, panel, badge, button, dialog | — (`requests.*`) | Default; 7 trạng thái yêu cầu theo dữ liệu |
| SC-26 | `/projects/[id]/documents` (giữ `segment=`) | `documents/documents-client.js` | G-PROJ | workspace-shell, project-nav, data-table, badge, file-input, notice | — (`documents.*`) | Default; 4 trạng thái tài liệu; tải lên lỗi hoặc vượt giới hạn (theo bàn giao §6) |
| SC-27 | `/projects/[id]/dossier` | `dossier/page.js`, `dossier-deadline.js` | G-PROJ | workspace-shell, project-nav, panel, badge, notice | — (`dossier.*`) | Default |
| SC-28 | `/projects/[id]/bilingual/[docCode]` | `bilingual/[docCode]/draft-editor.js` | G-PROJ | workspace-shell, project-nav, text-area, checkbox, file-input, badge, notice | — (`drafts.*`, `glossary.*`) | Default; lỗi lưu từng đoạn và thử lại; hai cột từ 768 |
| SC-29 | `/projects/[id]/timeline` | `timeline/timeline-client.js` | G-PROJ | workspace-shell, project-nav, timeline, notice | — (`timeline.*`) | Recommended timeline (**X-14**) |
| SC-30 | `/requirements` | `requirements/library-client.js` | G-PUB | search-field, filter-dropdown, data-table, empty-state | — (`requirements.*`) | Default |
| SC-31 | `/requirements/[slug]` | `requirements/[slug]/page.js` | G-PUB | breadcrumb, page-header, panel, badge | — (`requirements.*`) | Default; *Retired*; không tồn tại |
| SC-32 | `/projects/[id]/provinces` | `provinces/provinces-client.js`, `provinces-view.js` | G-PROJ | workspace-shell, project-nav, panel, badge, button, notice | — (`notices.*`) | Crew draft blocked, Crew submission, Staff review |
| SC-33 | `/consult` | `consult/consultation-form.js`, `consultation-view.js` | G-PROJ | form-row, select, text-area, button, badge, notice | — (`consult.*`) | Default one proposed time, From content pre-check |
| SC-34 | `/admin` (**chưa có page**) | — | G-ADMIN | workspace-shell, admin-nav, panel, data-table | toàn bộ (`admin.overview.*`) | Default |
| SC-35 | `/admin/locations` | `admin/locations/admin-locations-client.js`, `admin-locations-view.js` | G-ADMIN | workspace-shell, admin-nav, data-table, form-row, text-field, badge, dialog | — (`admin.*`) | Default (frame *N1 pending*, **X-11**, **X-12**) |
| SC-36 | `/admin/verification` | `verification/verification-queue.js`, `queue-view.js` | G-ADMIN | workspace-shell, admin-nav, data-table, tabs, badge, dialog | — (`queue.*`, `verification.*`) | Default |
| SC-37 | `/admin/legal-rules` | `legal-rules/rules-client.js` | G-ADMIN | workspace-shell, admin-nav, data-table, form-row, text-area, badge, dialog | — (`rules.*`) | Default |
| SC-38 | `/admin/moderation` (**chưa có page**) | — | G-ADMIN | workspace-shell, admin-nav, data-table, badge, dialog | toàn bộ (`moderation.*`) | Default |
| SC-39 | `/admin/demand` (**chưa có page**) | — | G-ADMIN | workspace-shell, admin-nav, panel, data-table | toàn bộ (`demand.*`) | Default |
| SC-40 | `/admin/reports` (**chưa có page**) | — | G-ADMIN | workspace-shell, admin-nav, panel, button | toàn bộ (`reports.*`) | Default |
| SC-41 | `/admin/audit` (**chưa có page**) | — | G-ADMIN | workspace-shell, admin-nav, data-table, filter-dropdown | toàn bộ (`audit.*`) | Default, Audit design fixture |
| SC-42 | `/privacy` | `privacy/page.js`, `components/legal/*` | G-PUB | page-header, language-switch, panel, notice | — (`legal.*`) | Bản tiếng Việt, Guest, Accepted earlier version, Version unavailable |
| SC-43 | `/terms` | `terms/page.js`, `components/legal/*` | G-PUB | như SC-42 | — (`legal.*`) | như SC-42 |
| SC-48 | `/pre-check/r/[id]` | `pre-check/r/[id]/result-view.js`, `finding-card.js` | G-PUB | panel, badge, notice, empty-state, button | `precheck.result.session_expired` (frame *Hết phiên / Session expired*; chưa thấy khoá tương ứng, kiểm tra lại `precheck.*` trước khi thêm) | Default (có phát hiện), No findings (kèm câu giới hạn chế độ từ khoá), Check unavailable, Session expired, Save requires access |

Khoá dùng chung đề xuất (namespace `ui.*`, thêm một lần):
- `ui.loading`, `ui.retry`, `ui.close`, `ui.cancel`;
- `ui.menu.open`, `ui.menu.close`;
- `ui.skip_to_content`, `ui.breadcrumb`, `ui.required`;
- `ui.file.too_large`, `ui.file.wrong_type`.

Các namespace hiện có đã có khoá riêng cho *thử lại* và *đang tải* (`notification.retry`, `search.loading`, …). Giữ các khoá đó; `ui.*` chỉ dùng cho component mới.

Trang có route nhưng **không có mã SC và không có frame**, vẫn áp token và `ui/`:
- `/projects/[id]/content` (SC-48 trong dự án);
- `/admin/notices`;
- `/admin/partners/invite`;
- `/invitations/partner/[code]`;
- `/legal/nda`;
- `/projects/[id]/provinces/[noticeId]/print` (trang in: giữ font serif in ấn, không áp header và footer).

Xem **X-07**.

### Thứ tự đề xuất

1. Nền: `tokens.css`, font, `ui/` cơ bản (button, text-field, panel, notice, các state), header và footer, `/dev/ui`, `check-ui`.
2. G-AUTH và G-PUB (SC-04 đến SC-09, SC-42, SC-43, SC-01 đến SC-03, SC-48, SC-30, SC-31).
3. G-LOC (SC-14, SC-15, SC-16).
4. G-PROJ (workspace-shell, project-nav, SC-10 đến SC-13, SC-26 đến SC-29, SC-32, SC-33).
5. G-PART (SC-19 đến SC-25).
6. G-ADMIN (SC-35 đến SC-37 và các trang quản trị không có frame).

SC-17, SC-18, SC-34 và SC-38 đến SC-41 chỉ làm sau khi chốt phạm vi (bàn giao §7), mỗi màn một PR riêng.

Mỗi nhóm là một PR. Sau mỗi nhóm chạy `npm test`, `npm run build`, `npm run check:i18n`, `npm run check:ui`, `npm run test:visual`.

---

## 4. Cách viết style

1. **Token**: `app/styles/tokens.css` chứa biến CSS ở `:root` (mục 1) và phần nền tối thiểu: `box-sizing`, `body` (màu, font, nền ivory), `:focus-visible`, `.visually-hidden`.
2. **Import CSS toàn cục**: `app/layout.js` import `./styles/tokens.css`. Đây là CSS toàn cục duy nhất, vì Next 14 chỉ cho import CSS toàn cục ở layout gốc.
3. **CSS Modules**: mỗi component `ui/` và mỗi màn dùng `*.module.css`. Next.js hỗ trợ sẵn, không cần thêm thư viện. Trong file module chỉ dùng `var(--…)` từ `tokens.css`; không viết mã màu, cỡ chữ hay khoảng cách bằng số. Ngoại lệ: `0`, `1px` cho viền, `100%`, giá trị tính từ dữ liệu.
4. **Font**: `next/font/google` trong `app/layout.js` (mục 1.2), gán `className` có biến `--font-sans` và `--font-serif` lên thẻ `<html>`.
5. **Không thêm thư viện giao diện** (không Tailwind, không UI kit, không CSS-in-JS).
6. **Thay `style={{…}}`**: thay dần các style inline đang chứa mã màu bằng `className`. Đếm ngày 20/12/2026: 620 mã hex trong 57 file của `app/`, và 34 file có hằng `const C = {…}`. `style` chỉ còn cho giá trị động như phần trăm của gauge.
7. **Giữ nguyên ranh giới server/client**, `export const dynamic`, các `import` đọc dữ liệu, tên field và `href` (L1, L2).

Hai rủi ro cần nêu trong PR nền:
- `next/font/google` tải font lúc `next build`. Máy build không có mạng thì build lỗi. Vercel có mạng. Với CI offline, **CẦN XÁC NHẬN**: chấp nhận, hoặc chuyển sang `next/font/local` với tệp font OFL đặt trong repo.
- Thay style của `app/page.js` không được làm hỏng các test của trang chủ: không có chữ *VFDA*, không có `<img>` hay *logo* trong `app/page.js`. Xem **X-02**.

---

## 5. Kiểm tra

### 5.1 `scripts/check-ui.mjs` và `docs/design/ui-baseline.json`

Lệnh: `npm run check:ui`. Đề xuất chạy thêm trong `npm test` qua một test mỏng `tests/unit/ui-check.test.js`.

Script quét `app/**/*.js` (bỏ qua `app/api/`) và `app/**/*.module.css`, rồi đếm theo từng file:

| Luật | Ý nghĩa |
|---|---|
| U1 | Mã màu `#…`, `rgb(`, `hsl(` ngoài `app/styles/tokens.css` |
| U2 | `style={{` có thuộc tính màu, font, cỡ chữ, khoảng cách, bo góc hoặc bóng |
| U3 | `var(--x)` mà `x` không khai báo trong `tokens.css` |
| U4 | `font-family` ngoài `tokens.css` (trừ trang in) |
| U5 | Thẻ `<button>`, `<input>`, `<select>`, `<textarea>` dùng trực tiếp trong màn thay vì component `ui/` (cho phép bên trong `app/components/ui/`) |

`docs/design/ui-baseline.json` ghi số vi phạm hiện tại của từng file, theo luật *chỉ được giảm*:
- số tăng → lỗi;
- số giảm → script in nhắc cập nhật baseline;
- file mới phải bằng 0.

Khi mọi file về 0 thì xoá baseline.

### 5.2 Trang `/dev/ui`

- File `app/dev/ui/page.js` hiển thị mọi component `ui/` ở mọi biến thể và trạng thái, kèm một khung đổi bề rộng 360, 390, 768, 1440.
- Ở production, trang gọi `notFound()` khi `process.env.NODE_ENV === 'production'`.
  - **CẦN XÁC NHẬN**: Vercel Preview cũng chạy `production`, nên trang cũng 404 ở Preview. Nếu muốn xem trên Preview thì cần thêm cờ môi trường riêng.
- Chữ trên trang dùng khoá `devui.*` (L3). Test `i18n-no-hardcoded` quét cả thư mục này.
- Trang không đọc dữ liệu thật; dữ liệu mẫu là props tĩnh. Đây là ngoại lệ có chủ ý của L5, chỉ cho trang này.

### 5.3 `tests/visual/` bằng Playwright

- Lệnh `npm run test:visual` chạy `playwright test -c tests/visual/playwright.config.mjs`. Nằm ngoài `npm test`, vì mẫu glob của `npm test` chỉ gồm `tests/foundational`, `unit`, `contracts`.
- Bốn project Playwright có viewport 360, 390, 768 và 1440 (chiều cao theo trang).
  - Trang chụp: các route của 44 màn có page, cùng `/dev/ui`, ở VI (cookie ngôn ngữ). EN chạy cho một tập nhỏ.
  - Ảnh chuẩn lưu ở `tests/visual/__screenshots__/`. Ảnh Figma trong `docs/design/figma/` chỉ để người duyệt so bằng mắt, không so pixel (khác dữ liệu và font render).
- Dữ liệu: SQLite và seed (không đặt biến Supabase), `LLM_PROVIDER=mock`. Che các vùng thay đổi theo thời gian (ngày, đếm ngược).
- Màn cần đăng nhập: cách đóng vai **CẦN XÁC NHẬN**.
  - `x-mock-role` chỉ có hiệu lực khi `NODE_ENV=test`.
  - `MOCK_AUTH_DEFAULT_ROLE` chỉ có hiệu lực ngoài production (`lib/auth/session.js`).
  - Đề xuất: chạy `next dev` với `MOCK_AUTH_DEFAULT_ROLE` theo từng vai trò, mỗi vai trò một cổng.
- Thêm thư viện: `@playwright/test` (devDependency). Đây không phải thư viện giao diện, nhưng theo `AGENTS.md` §2, dependency mới phải được `plan.md` nêu tên và được duyệt. **CẦN XÁC NHẬN**. Trình duyệt Playwright tải riêng, không nằm trong repo.

---

## 6. Conflicts

Chỗ Figma khác spec hoặc code. Mọi dòng đã được Nguyễn Trần Nam quyết ngày 22/12/2026 (cột *Quyết định*). Cột *Bằng chứng* ghi nơi đã thấy.

| ID | Chủ đề | Figma | Spec / code | Bằng chứng | Ai quyết | Quyết định (22/12/2026) |
|---|---|---|---|---|---|---|
| X-01 | *Coming soon* ở tính năng đã có (SC-01) | Frame `21:16983`: mục 01 *Does the content run into any rule?*, 03 *Who is the Vietnamese partner…*, 04 *What is the latest date to file?* ghi *Coming soon*; nút *Quick content check* tắt, *No sign-up · Coming soon*. Cùng frame đó, header lại có link *Content check* và *Partners* | Code và test cũng để *soon* (`app/landing-content.js`, D2/SR-012, `tests/unit/landing-page.test.js`), trong khi `/pre-check` (SC-03), `/partners` (SC-19) và đếm ngược `/projects/[id]/timeline` (SC-29) đã chạy | `docs/design/figma/SC-01-1440.png`, `landing-content.js` | Group C (SR-012 *chỉ không quảng bá module chưa có*). Đổi sẽ phải sửa một test cũ, cần duyệt | Hiện tính năng thật ở cả 4 mục của SC-01, không còn *Coming soon*; mỗi mục là liên kết như mục 02. |
| X-02 | Logo và ảnh trên trang chủ | Frame SC-01 có logo (biểu tượng + chữ) trong header và tranh phong cảnh làm nền | Clarifications Q3: trang chủ không có logo hay ảnh cho tới khi VFDA đồng ý bằng văn bản. Test *no logo or other image on the landing page* (chỉ quét `app/page.js`; header là component riêng nên test vẫn qua) | `SC-01-1440.png`, `tests/unit/landing-page.test.js` | VFDA / Group C | Cho phép logo CINEMATCH và tranh phong cảnh trên trang chủ. Vẫn cấm tên và logo VFDA tới khi VFDA đồng ý bằng văn bản (`tools/decisions.py` M1 #3). Test đổi thành *no VFDA name or logo on the landing page*. |
| X-03 | Tài liệu bàn giao lệch file | `design-system-state-light-v4.json` ghi Logo có 2 biến thể, frame SC-14/16/01 là `19:2085`, `19:2216`, `19:2344` | File hiện có Logo 4 biến thể; frame hiện là `21:17009`, `21:17041`, `21:16983` | `figma-tokens.md` §4.14, `figma/index.md` | Người giữ `docs/design/handoff/` | Dùng `docs/design/figma/index.md` làm nguồn id frame. Không sửa file bàn giao. |
| X-04 | Bề rộng nội dung tối đa | Lưới 1440: lề 80, vùng nội dung 1280 | Bàn giao §4 và `FRONTEND_INTEGRATION.txt`: tối đa 1200 px, đệm ngang 16 px; code đang dùng 1200 | khung `52:2012`; `site-header.js` (`maxWidth: '1200px'`) | Group C (thiết kế) | Bề rộng nội dung tối đa 1200 px, lề ngang 16 px. |
| X-05 | Mục của điều hướng dự án | *ProjectNav* có biến thể Active = 12, 14, 19, 03, 26, 27, 28, 29, 32, 33, 13: có **Địa điểm (14)** và **Tư vấn VFDA (33)**; *Đối tác* là SC-19 (danh bạ) | `project-nav.js`: Tổng quan, Kiểm tra nội dung (`/projects/[id]/content`), Hồ sơ, Bộ tài liệu, Bản song ngữ, Đếm ngược, Đối tác → `/requests?project=` (SC-24), Tỉnh, Cài đặt. Không có Địa điểm và Tư vấn | `figma-tokens.md` §5, `app/projects/[id]/project-nav.js` | Chủ module M0 | Thứ tự theo Figma: Tổng quan · Kiểm tra nội dung · Hồ sơ · Bộ giấy tờ · Bản song ngữ · Hạn nộp · Địa điểm (`/locations?project=<id>`) · Đối tác (`/partners?project=<id>`) · Tỉnh · Tư vấn VFDA (`/consult?project=<id>`) · Cài đặt. |
| X-06 | Điều hướng quản trị | *AdminNav* có Active = 35, 36, 37, 38, 39, 40, 41 | Code có thêm `/admin/notices` và `/admin/partners/invite` (không có trong AdminNav); SC-34, SC-38 đến SC-41 chưa có page, nên link trong nav sẽ dẫn tới trang không tồn tại | `site-header.js` dòng 53–57 | Chủ module M10 / SYS | Admin-nav chỉ hiện mục có route thật và đúng vai. Thêm *Thư báo tỉnh* (`/admin/notices`) và *Mời đối tác* (`/admin/partners/invite`). |
| X-07 | Màn không có frame | SC-24 (hộp thư yêu cầu) không có frame | Có page `/requests`; ngoài ra `/projects/[id]/content`, `/admin/notices`, `/admin/partners/invite`, `/invitations/partner/[code]`, `/legal/nda`, trang in thông báo không có mã SC và không có frame | `figma/index.md`, `find app -name page.js` | Người giữ `docs/screens/` | Màn không có frame dùng token và mẫu gần nhất: `/requests` theo bảng của SC-36; `/projects/[id]/content` theo SC-48; `/admin/notices` và `/admin/partners/invite` theo workspace-shell và SC-36; `/legal/nda` theo SC-42; trang in giữ kiểu in. |
| X-08 | Header theo vai trò | *Web-aligned shell* có header riêng cho guest, member, partner, staff, legal, admin; người đã đăng nhập dùng header cao 128 (hai hàng); mobile có menu thu gọn | Code: một hàng link xuống dòng theo `flexWrap`, không có menu thu gọn (bàn giao: *the compact Figma menu is a redesign*). Danh sách link theo vai trò trong Figma chưa đối chiếu với code | `107:15102`, `110:24790`; `site-header.js` | Group C; mở frame trước khi dựng | Giữ header theo vai đã làm ở E1. |
| X-09 | Route của SC-26 | Tên frame không ghi route | Screen Spec SC-26 ghi `/projects/[id]/dossier` (đã dùng cho SC-27); code dùng `/projects/[id]/documents` (build-log §3 dòng 82) | build-log | Người giữ `docs/screens/` | Giữ route `/projects/[id]/documents` cho SC-26. Người giữ `docs/screens/` sửa generator. |
| X-10 | Trạng thái lỗi của SC-15 | Frame *05 Network retry* và *06 Fallback confirmation* | Screen Spec SC-15 *Error*: *Couldn't analyse right now* + *Search by filters*; code chuyển sang bộ trích luật khi Gemini lỗi (build-log §3 dòng 10). Code chưa có màn *Network retry* riêng | build-log; `lib/i18n` chỉ có `match.fallback.*` | Chủ module M3 | Giữ hành vi của code (Gemini lỗi → bộ trích luật, kèm thông báo), dùng frame *06 Fallback confirmation*. Frame *05 Network retry* chỉ dùng khi cả hai cách đều lỗi. |
| X-11 | Số trường của SC-35 | Frame *Default · sample · N1 pending* (chưa mở) | Screen Spec SC-35 ghi 18 trường; FR-002 và code 20 trường (build-log §3 dòng 11) | build-log | Người giữ `docs/screens/`; mở frame `84:7867` | SC-35 có 20 trường theo FR-002. |
| X-12 | Nhãn *N1 pending* | Frame SC-17, SC-18, SC-35 đều mang *Default · sample · N1 pending* | Không tài liệu nào trong repo định nghĩa *N1* | `figma/index.md` | Người thiết kế | *N1 pending* chờ người thiết kế. Trong lúc chờ, dựng theo Screen Spec và token. |
| X-13 | Tab giai đoạn của SC-10 (chưa xác minh trong Figma) | Cần mở `108:29483` và `84:15928` | Screen Spec SC-10: *preparing / shot / archived*; code: Draft / Preparing / Archived (build-log §3 dòng 34) | build-log | Group C | Giữ tab giai đoạn của code: Draft / Preparing / Archived. |
| X-14 | Chữ *passed* trong SC-29 (chưa xác minh trong Figma) | Cần mở `84:16181` và `108:30915` | Screen Spec SC-29 có câu *passed* (từ cấm BR-003); code đã đổi cách viết (build-log §3 dòng 66) | build-log | Người giữ `docs/screens/` | Giữ cách viết của code; không dùng từ cấm BR-003. |
| X-15 | Nút nhỏ | Button `Size=Small` vẫn cao 48, chỉ hẹp hơn (96 so với 180) | Code có nút cao khoảng 32–36 px ở bảng và danh sách | `figma-tokens.md` §4.1 | Người thiết kế | Nút trong form và hành động chính cao 48. Thêm biến thể *compact* cao 36, chỉ cho nút trong bảng. |
| X-16 | Nút có bề rộng cố định | *M5 controls* (`129:16375`) có 21 nút rộng cố định (64 … 896 px) | Nút trong code co theo nội dung; bản dịch VI/EN dài khác nhau | `figma-tokens.md` §5 | Người thiết kế (đề xuất: bề rộng theo nội dung hoặc 100% ở mobile) | Nút rộng theo nội dung. Ở 360 px, nút hành động chính rộng 100 %. |
| X-17 | Màu không gắn biến | Icon, Logo, Header, Footer dùng mã màu thô (`#0C3044`, `#147A74`, `#E9B95F`, `#FAF8F4`) | L4 yêu cầu chỉ dùng token | `figma-tokens.md` §6 | Người thiết kế (gắn biến trong Figma); code vẫn dùng token | Code luôn dùng token. Người thiết kế gắn biến trong Figma. |
| X-18 | Bo góc 16 | Khung quy chuẩn nói panel lớn bo 16 | Không component nào trong 14 bộ dùng `dimension/16` làm bo góc | `figma-tokens.md` §6 | Người thiết kế | Bo góc 16 cho panel lớn và hộp thoại; 8 cho thẻ và ô nhập. |

Việc còn phải làm theo quyết định, đối chiếu với code của nhánh `integration/design-decisions` ngày 22/12/2026:
- **X-01:** chưa làm. `app/landing-content.js` vẫn để mục 01, 03, 04 và nút *Quick content check* ở trạng thái *soon*. Test *SR-012 / D2* trong `tests/unit/landing-page.test.js` kiểm điều đó, nên test và code phải đổi cùng lúc.
- **X-02:** test đã đổi (build-log §3 dòng 86). Trang chủ chưa có logo hay tranh.
- **X-05:** chưa làm. `app/projects/[id]/project-nav.js` chưa có *Địa điểm* và *Tư vấn VFDA*. *Đối tác* còn trỏ tới `/requests?project=`. Nhãn hiện là *Bộ tài liệu* và *Đếm ngược*, khác *Bộ giấy tờ* và *Hạn nộp*. Chưa kiểm `/locations`, `/partners` và `/consult` có đọc `?project=` không.
- **X-06:** khớp. `lib/admin/menu.js` đã có `/admin/notices` và `/admin/partners/invite`; `app/admin/admin-menu.js` chỉ hiện mục có `ready: true`.
- **X-09, X-11:** người giữ `docs/screens/` sửa generator.
- **X-15:** chưa có biến thể *compact* 36 trong `app/components/ui/button.js`.
- **X-18:** `--radius-card` trong `app/styles/tokens.css` đang là 12 px, khác mức 8 của quyết định cho thẻ.

Các điểm **chưa đối chiếu được**, vì Figma MCP đã hết lượt gọi và ảnh chưa xuất:
- câu chữ trong frame có dùng từ cấm BR-003 hay tên VFDA trên trang chủ không;
- 5 bước của SC-25 (build-log §3 dòng 54);
- SC-32 và SC-33 còn vẽ *VFDA gửi* không (dòng 42);
- các trạng thái của SC-12 có khớp D5 (*— chưa tính*, *tính từ N trên M chỉ số*) không.

Mở frame theo `figma/index.md` trước khi dựng nhóm tương ứng, rồi bổ sung vào bảng này.

---

## 7. Việc cần người quyết trước khi bắt đầu

Đã quyết ngày 22/12/2026 (Nguyễn Trần Nam).

1. **Trang chủ, bề rộng, điều hướng.** X-01, X-02, X-04, X-05 và X-06 đã quyết (mục 6), nên không còn chặn bước 1 của thứ tự đề xuất.
2. **Các giá trị CẦN XÁC NHẬN ở mục 1 đến mục 5** dùng giá trị đề xuất trong plan. Chỗ plan không có đề xuất thì giữ trạng thái mở, không tự đặt giá trị.

   | Giá trị | Mục | Áp dụng |
   |---|---|---|
   | Màu nền thông báo thành công, cảnh báo, lỗi | 1.1 | Plan không đề xuất, chỉ ghi giá trị code đang dùng (`#f0fdf4`, `#fffbeb`, `#fef2f2`): **còn mở** |
   | Viền ô nhập khi có lỗi | 1.1 | `--color-danger` |
   | Màu lớp phủ sau hộp thoại | 1.1 | Không có đề xuất: **còn mở** |
   | Màu chữ trên nền tối | 1.1 | Plan chỉ nêu ví dụ `color/ivory`: **còn mở** |
   | Cỡ chữ ở 360 | 1.3 | Như 390 |
   | Các style 18, 20, 26, 28, 32, 38, 40, 42 | 1.3 | Chỉ dùng khi frame của màn dùng chúng |
   | Số lớn của Journey Step | 1.3 | `serif/bold/36`, chỉ cho component đó |
   | `--radius-panel` 16 | 1.4 | Đã quyết ở X-18 |
   | Đệm panel ở 768 và 390 | 1.4 | Không có đề xuất: **còn mở** |
   | Vòng focus | 1.4 | `outline: 2px solid var(--color-teal); outline-offset: 2px` |
   | Thời gian chuyển động, thứ tự lớp (z-index) | 1.4 | Không có đề xuất: **còn mở** |
   | Lưới 360 | 1.5 | 4 cột, lề 16, gutter 16, vùng nội dung 328 |
   | Điểm bắt đầu bố cục desktop | 1.5 | Mobile < 768, tablet 768–1279, desktop ≥ 1280 |
   | Bề rộng nội dung tối đa | 1.5 | 1200 px (X-04) |
   | Chiều cao header theo trang | 1.5 | Theo header E1 (X-08). Plan không đề xuất số cho từng trang: **còn mở** |
   | Filter Dropdown: `<select>` gốc hay listbox | 2.1 | Không có đề xuất (code đang dùng `<select>` gốc): **còn mở** |
   | Biểu tượng thư viện còn thiếu | 2.1 | Không tự vẽ, chờ thiết kế: **còn mở** |
   | Kích thước các mẫu ở 2.2; thiết kế trạng thái khi Figma chỉ có *Default* | 2.2, 3 | Theo frame khi có; nếu không có thì theo Screen Spec và token (X-07, X-12) |
   | `next/font/google` khi build offline | 4 | Không có đề xuất (hai cách: chấp nhận, hoặc `next/font/local`): **còn mở** |
   | `/dev/ui` trên Vercel Preview | 5.2 | Không có đề xuất: **còn mở** |

3. **Test giao diện.**
   - Duyệt `@playwright/test` làm devDependency (mục 5.3; đã có trong `package.json`).
   - Duyệt cách đóng vai trong test hình: `next dev` với `MOCK_AUTH_DEFAULT_ROLE`, mỗi vai một cổng.
   - Cách đóng vai này chỉ dùng ngoài production: `lib/auth/session.js` bỏ qua `MOCK_AUTH_DEFAULT_ROLE` khi `NODE_ENV=production`.
4. **Phạm vi của SC-17, SC-18, SC-34, SC-38 đến SC-41** (bàn giao §7): chưa có quyết định trong đợt này, **còn mở**.
