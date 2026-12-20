# CINEMATCH — Figma design tokens and components

Source: Figma file `y5PnoEvUHpzoo80IiLC7zg`, page **01 – Design System** (`1:2`).
Read on 20/12/2026 through the Figma MCP (read-only: local variables, local text, effect, paint and grid styles, and the 14 component sets of the section *CINEMATCH / Step 4 / Light v4*, `19:1628`).
Every value below names the Figma variable or style it comes from. A value marked **no variable** is a raw value in Figma, not bound to any variable or style.

Link to a node: `https://www.figma.com/design/y5PnoEvUHpzoo80IiLC7zg?node-id=<id with - instead of :>`.

## 1. Variables

The file has three local variable collections, each with one mode (`Mode 1`). **Light v4** is the current library: the guideline frame *Quy chuẩn thiết kế web* (`52:1912`) and every one of the 14 component sets use it. *Screens v1* and *Editorial v3* are older collections that are still in the file.

### 1.1 Colours — collection `CINEMATCH / Light v4`

Scopes of every colour: `FRAME_FILL`, `SHAPE_FILL`, `TEXT_FILL`, `STROKE_COLOR`. The role column is the text of the guideline frame `52:1919` (*01 Màu theo vai trò*).

| Figma variable | Value | Role (from the guideline frame) |
|---|---|---|
| `color/ivory` | `#FAF8F4` | Nền trang |
| `color/paper` | `#FFFFFF` | Thẻ, ô nhập và bộ lọc |
| `color/navy` | `#0C3044` | Tiêu đề, tên và chữ trên nút vàng |
| `color/body` | `#344B58` | Nội dung đọc chính |
| `color/muted` | `#5D6B72` | Tỉnh, ngày và nội dung phụ |
| `color/border` | `#DDDCD4` | Viền và đường phân cách |
| `color/teal` | `#147A74` | Liên kết, focus và mục đang chọn |
| `color/gold` | `#E9B95F` | CTA chính và nét nhấn nhỏ |
| `color/sage` | `#EAF2EC` | Nền xác minh và khối thông tin nhẹ |
| `color/sand` | `#F4EDDF` | Nền footer và ghi chú nhẹ |
| `color/success` | `#176D4D` | Xác minh và thành công |
| `color/warning` | `#875A0C` | Cảnh báo |
| `color/danger` | `#AD3F3E` | Lỗi và hành động nguy hiểm |

Guideline note (`52:1973`): the gold button uses navy text; the page background stays ivory or paper.

### 1.2 Spacing and corner radius — collection `CINEMATCH / Light v4`

Scopes of every value: `CORNER_RADIUS`, `GAP`. The same variables serve spacing and radius.

| Figma variable | Value (px) |
|---|---|
| `dimension/0` | 0 |
| `dimension/4` | 4 |
| `dimension/8` | 8 |
| `dimension/12` | 12 |
| `dimension/16` | 16 |
| `dimension/20` | 20 |
| `dimension/24` | 24 |
| `dimension/32` | 32 |
| `dimension/48` | 48 |
| `dimension/64` | 64 |
| `dimension/80` | 80 |

How they are used, per the guideline frame `52:1999` (*03 Khoảng cách và bo góc*): 4–8 for labels and icons; 24 between small blocks; 32 between groups; 48 between sections on mobile; 64 between sections on desktop. Radius 8 for buttons and inputs (`dimension/8`), 12 for cards (`dimension/12`), 16 for large panels (`dimension/16`).

### 1.3 Older collections (still in the file, not used by the Light v4 components)

`CINEMATCH / Screens v1` (11 colours) and `CINEMATCH / Editorial v3` (16 colours), one mode each. Values that differ from Light v4 or exist only there:

| Figma variable | Screens v1 | Editorial v3 | Light v4 |
|---|---|---|---|
| `color/border` | `#D9DFDD` | `#D9DFDD` | `#DDDCD4` |
| `color/ink` | `#172E3B` | `#172E3B` | — |
| `color/soft` | `#F2EFE8` | `#F2EFE8` | — |
| `color/tealSoft` | `#E1F1EC` | `#E1F1EC` | — |
| `color/deep` | — | `#082535` | — |
| `color/cream` | — | `#F8F3E9` | — |
| `color/warm` | — | `#EBE5D9` | — |
| `color/paleGold` | — | `#F5E9CC` | — |
| `color/lightText` | — | `#CAD8DA` | — |

`color/ivory`, `paper`, `navy`, `teal`, `gold`, `body` and `muted` have the same values in all three collections.

## 2. Text styles

The file has no font, size or weight variables: typography lives in text styles. There are 68 local text styles in two groups. Letter spacing is 0 %, text case is *original* and decoration is *none* in all of them.

### 2.1 `CINEMATCH / Light v4 / …` (current library, 27 styles)

Line height: **125 %** for every serif style and **150 %** for every sans style.

| Figma text style | Font | Weight | Size (px) | Line height |
|---|---|---|---|---|
| `CINEMATCH / Light v4 / serif/bold/44` | Noto Serif | Bold | 44 | 125 % |
| `CINEMATCH / Light v4 / serif/bold/42` | Noto Serif | Bold | 42 | 125 % |
| `CINEMATCH / Light v4 / serif/bold/40` | Noto Serif | Bold | 40 | 125 % |
| `CINEMATCH / Light v4 / serif/bold/38` | Noto Serif | Bold | 38 | 125 % |
| `CINEMATCH / Light v4 / serif/bold/36` | Noto Serif | Bold | 36 | 125 % |
| `CINEMATCH / Light v4 / serif/bold/32` | Noto Serif | Bold | 32 | 125 % |
| `CINEMATCH / Light v4 / serif/bold/30` | Noto Serif | Bold | 30 | 125 % |
| `CINEMATCH / Light v4 / serif/bold/28` | Noto Serif | Bold | 28 | 125 % |
| `CINEMATCH / Light v4 / serif/bold/26` | Noto Serif | Bold | 26 | 125 % |
| `CINEMATCH / Light v4 / serif/bold/24` | Noto Serif | Bold | 24 | 125 % |
| `CINEMATCH / Light v4 / serif/bold/22` | Noto Serif | Bold | 22 | 125 % |
| `CINEMATCH / Light v4 / serif/bold/20` | Noto Serif | Bold | 20 | 125 % |
| `CINEMATCH / Light v4 / sans/regular/20` | Inter | Regular | 20 | 150 % |
| `CINEMATCH / Light v4 / sans/regular/18` | Inter | Regular | 18 | 150 % |
| `CINEMATCH / Light v4 / sans/bold/18` | Inter | Bold | 18 | 150 % |
| `CINEMATCH / Light v4 / sans/regular/16` | Inter | Regular | 16 | 150 % |
| `CINEMATCH / Light v4 / sans/bold/16` | Inter | Bold | 16 | 150 % |
| `CINEMATCH / Light v4 / sans/regular/15` | Inter | Regular | 15 | 150 % |
| `CINEMATCH / Light v4 / sans/bold/15` | Inter | Bold | 15 | 150 % |
| `CINEMATCH / Light v4 / sans/regular/14` | Inter | Regular | 14 | 150 % |
| `CINEMATCH / Light v4 / sans/bold/14` | Inter | Bold | 14 | 150 % |
| `CINEMATCH / Light v4 / sans/regular/13` | Inter | Regular | 13 | 150 % |
| `CINEMATCH / Light v4 / sans/bold/13` | Inter | Bold | 13 | 150 % |
| `CINEMATCH / Light v4 / sans/regular/12` | Inter | Regular | 12 | 150 % |
| `CINEMATCH / Light v4 / sans/bold/12` | Inter | Bold | 12 | 150 % |
| `CINEMATCH / Light v4 / sans/regular/11` | Inter | Regular | 11 | 150 % |
| `CINEMATCH / Light v4 / sans/bold/11` | Inter | Bold | 11 | 150 % |

Roles, from the guideline frame `52:1974` (*02 Kiểu chữ theo vai trò*):

| Role | Styles |
|---|---|
| Page title (desktop / tablet / mobile) | `serif/bold/44` / `serif/bold/36` / `serif/bold/30` |
| Section title | `serif/bold/24` |
| Main text (desktop / small screens) | `sans/regular/16` / `sans/regular/15` |
| Controls (inputs and navigation / buttons) | `sans/regular/14` / `sans/bold/14` |
| Directory SC-19 (crew, company and province names) | `sans/regular/13` |
| Secondary labels (notes / badges and labels) | `sans/regular/12` / `sans/bold/11`–`sans/bold/12` |

### 2.2 `CINEMATCH / Screens / …` (older group, 41 styles)

Named `CINEMATCH / Screens / <font> / <weight> / <size> / <line height>`; the name carries every value, so they are only summarised here.

- Noto Serif Bold, line height 145 %: 20, 23, 25, 26, 28, 32, 40, 42, 44.
- Noto Serif Bold, line height 132 %: 42.
- Noto Serif Bold, line height 122 %: 22, 24, 26, 27, 28, 30, 34, 38, 48, 52.
- Inter Regular, line height 145 %: 12, 13, 14, 15, 16, 17, 19, 20. Inter Regular 13 / 150 %, 18 / 165 %, 19 / 160 %.
- Inter Bold, line height 145 %: 11, 12, 13, 14, 15, 16, 17, 18, 19, 21.

None of the 14 Light v4 component sets uses this group.

## 3. Effect styles (shadows)

| Figma effect style | Effect | Colour | Opacity | X / Y | Blur | Spread |
|---|---|---|---|---|---|---|
| `CINEMATCH / Light v4 / Soft elevation` | Drop shadow | `#0D262E` | 6 % | 0 / 5 | 18 | 0 |
| `CINEMATCH / Editorial / Soft elevation` (older) | Drop shadow | `#082433` | 7 % | 0 / 8 | 24 | 0 |

The file has **no paint styles and no grid styles**. The layout grids are written as text in the guideline frame `52:2010` (*04 Lưới và kiểm tra*), not as styles:

| Width | Columns | Margin | Gutter | Content width |
|---|---|---|---|---|
| Desktop 1440 | 12 | 80 | 24 | 1280 |
| Tablet 768 | 8 | 32 | 24 | 704 |
| Mobile 390 | 4 | 16 | 16 | 358 |

## 4. The 14 component sets (section `19:1628`)

All 14 are `COMPONENT_SET`s. *Sizes* are the variant frames (width × height in px). *Tokens* lists every variable bound anywhere in the set (property → variable), the text styles and the effect styles used. Radius tokens are bound to all four corners.

### 4.1 Button — `CINEMATCH / Light v4 / Button` (`19:2072`)

- Properties: `Size` = Regular | Small; `Type` = Primary | Secondary | Outline; `State` = Default | Hover | Focus | Disabled (24 variants); `Label` (text, default *Continue*); `ShowIcon` (boolean, default false); `Icon` (instance swap, default `Name=arrow`).
- Size: height 48; width 180 (Regular), 96–98 (Small); Focus variants are 4 px wider (184 / 100) for the focus ring. Horizontal auto layout, gap 8, radius `dimension/8`.

| Type | Default | Hover | Focus | Disabled |
|---|---|---|---|---|
| Primary | fill `color/gold` | fill `color/gold` + effect `Light v4 / Soft elevation` | fill `color/gold`, stroke `color/teal` | fill `color/sand` |
| Secondary | fill `color/sage` | fill `color/sage` + `Soft elevation` | fill `color/sage`, stroke `color/teal` | fill `color/sand` |
| Outline | fill `color/paper`, stroke `color/border` | same + `Soft elevation` | fill `color/paper`, stroke `color/teal` | fill `color/sand`, stroke `color/border` |

- Label text: style `Light v4 / sans/bold/14`, fill `color/navy` (disabled label `color/muted`).

### 4.2 Search Field — `CINEMATCH / Light v4 / Search Field` (`19:2073`)

- Properties: `State` = Default | Focus | Filled | Disabled; `Value` (text, default *Search locations…*).
- Size: 640 × 48 (Focus 642 × 48). Horizontal auto layout, padding 0 / 16 / 0 / 16, gap 12, radius `dimension/8`.
- Tokens: fill `color/paper` (Disabled `color/sand`); stroke `color/border` (Focus `color/teal`); text fills `color/body`, `color/muted`; text style `Light v4 / sans/regular/14`.
- No variable: search icon stroke `#0C3044`, 1.6 px.

### 4.3 Filter Dropdown — `CINEMATCH / Light v4 / Filter Dropdown` (`19:2074`)

- Properties: `State` = Default | Open | Selected | Disabled; `Value` (text, default *Any crew size*).
- Size: 280 × 48; Open 280 × 184. No auto layout; radius `dimension/8`.
- Tokens: fill `color/paper`, stroke `color/border`; inner fills `color/body`, `color/muted`, `color/navy`, `color/border`; text styles `Light v4 / sans/bold/14`, `Light v4 / sans/regular/13`.
- No variable: chevron stroke `#0C3044`, 1.6 px.

### 4.4 Status Badge — `CINEMATCH / Light v4 / Status Badge` (`19:2075`)

- Properties: `Status` = Open | SurveyInProgress | Paused.
- Size: height 28; width 72 / 188 / 164. Horizontal auto layout, radius `dimension/12`.
- Tokens: fill `color/sage` (Open), `color/sand` (SurveyInProgress, Paused); text and dot fills `color/success`, `color/warning`, `color/danger`; text style `Light v4 / sans/bold/12`.

### 4.5 Location Card — `CINEMATCH / Light v4 / Location Card` (`19:2076`)

- Properties: `Density` = Default | Selected | Compact; texts `Name` (*Tràng An Landscape Complex*), `Province`, `Reason`, `Missing` (*Seasonal data: No data yet*), `Score` (*82 / 100*).
- Size: Default 738 × 276, Selected 739 × 276 (horizontal auto layout, padding 0 / 24 / 0 / 0, gap 24); Compact 400 × 240 (no auto layout). Radius `dimension/12`; effect `Light v4 / Soft elevation` on all three.
- Tokens: fill `color/paper`; stroke `color/border` (Selected `color/teal`); inner fills `color/navy`, `color/muted`, `color/teal`, `color/success`, `color/sage`; padding `dimension/0`, `dimension/20`; gap `dimension/12`, `dimension/16`.
- Text styles: `Light v4 / serif/bold/22`, `sans/regular/14`, `sans/regular/13`, `sans/regular/12`, `sans/bold/13`, `sans/bold/12`, `sans/bold/11`.
- No variable: icon strokes `#0C3044`, 1.6 px.

### 4.6 Metadata Card — `CINEMATCH / Light v4 / Metadata Card` (`19:2077`)

- Properties: `Data` = Missing | Available; texts `Title` (*Logistics*), `Label0`–`Label4` / `Value0`–`Value4` (*Crew capacity, Nearest airport, Accommodation ≤20 km, Truck access, Grid power*; values default *No data yet*), `Verification` (*VFDA verification: No data yet*).
- Size: 400 × 305. Vertical auto layout, padding 24, gap 12 (`dimension/12`), radius `dimension/12`.
- Tokens: fill `color/paper`, stroke `color/border`; inner fills `color/navy`, `color/body`, `color/muted`, `color/border`; text styles `Light v4 / serif/bold/22`, `sans/regular/12`, `sans/regular/11`.

### 4.7 Image Gallery — `CINEMATCH / Light v4 / Image Gallery` (`19:2078`)

- Properties: `Photos` = Empty | Single | Multiple.
- Size: Empty 1282 × 184 (horizontal auto layout, padding 0 / 32 / 0 / 32, gap 24); Single and Multiple 1280 × 384. Radius `dimension/12`.
- Tokens: fill `color/sand`, stroke `color/border`; inner fills `color/navy`, `color/muted`; gap `dimension/12`; text styles `Light v4 / serif/bold/24`, `sans/regular/14`.
- No variable: photo icon strokes `#0C3044`, 1.6 px.

### 4.8 Contact Gate — `CINEMATCH / Light v4 / Contact Gate` (`19:2079`)

- Properties: `Access` = Guest | Member | Pending | Denied.
- Size: width 432; height 185 / 211 / 169 / 206. Vertical auto layout, padding 24, gap 16, radius `dimension/12`.
- Tokens: fill `color/sage` (Guest) or `color/paper` (others); stroke `color/border`; inner fills `color/navy`, `color/body`, `color/teal`; text styles `Light v4 / serif/bold/22`, `sans/regular/14`, `sans/bold/14`, `sans/bold/11`.

### 4.9 Uncertainty Item — `CINEMATCH / Light v4 / Uncertainty Item` (`19:2080`)

- Properties: `Availability` = Live | Soon; texts `Number` (*01*), `Question`, `Entry` (*Describe a scene →*).
- Size: 554 × 96. Horizontal auto layout, padding 16, gap 16, radius `dimension/8`.
- Tokens: fill `color/sage` (Live) or `color/paper` (Soon); stroke `color/border`; inner fills `color/navy`, `color/muted`, `color/teal`; text styles `Light v4 / sans/bold/14`, `sans/bold/12`, `sans/regular/12`.

### 4.10 Journey Step — `CINEMATCH / Light v4 / Journey Step` (`19:2081`)

- Properties: `Style` = Default; texts `Number` (*01*), `Title` (*Find your segment*), `Body`.
- Size: 240 × 220, no auto layout, radius `dimension/12`.
- Tokens: fill `color/paper`, stroke `color/border`; inner fills `color/gold` (number), `color/navy`, `color/body`; text styles `Light v4 / serif/bold/36`, `sans/bold/16`, `sans/regular/13`.

### 4.11 Header — `CINEMATCH / Light v4 / Header` (`19:2082`)

- Properties: `Device` = Desktop | Mobile.
- Size: Desktop 1440 × 88, Mobile 390 × 88. No auto layout.
- Tokens: fill `color/ivory`; inner fills `color/navy`, `color/muted`, `color/teal`, `color/gold`, `color/border`; inner button radius `dimension/8`; text styles `Light v4 / serif/bold/22`, `sans/regular/14`, `sans/regular/13`, `sans/bold/14`, `sans/bold/13`, `sans/bold/12`.
- No variable: the logo inside (fills `#147A74`, `#E9B95F`; strokes `#0C3044` 1.5–1.8 px, `#FAF8F4` 2 px) and icon strokes `#0C3044` 1.6 px.

### 4.12 Footer — `CINEMATCH / Light v4 / Footer` (`19:2083`)

- Properties: `Style` = Light.
- Size: 1440 × 112. No auto layout.
- Tokens: fill `color/sand`; inner fills `color/navy`, `color/muted`, `color/border`; text styles `Light v4 / serif/bold/22`, `sans/regular/12`.
- No variable: the logo inside (same raw colours as in the Header).

### 4.13 Icon — `CINEMATCH / Light v4 / Icon` (`19:2070`)

- Properties: `Name` = photo | search | chevron | arrow | lock | map | check | film.
- Size: 24 × 24 each.
- Tokens: none bound. No variable: strokes `#0C3044` (the value of `color/navy`), 1.6 px.

### 4.14 Logo — `CINEMATCH / Light v4 / Logo` (`19:2071`)

- Properties: `Layout` = Full | Mark | FullInverse | MarkInverse.
- Size: Full and FullInverse 240 × 48; Mark and MarkInverse 48 × 48.
- Tokens: fills `color/navy`, `color/ivory`; stroke `color/ivory`; wordmark text style `Light v4 / serif/bold/22`.
- No variable: fills `#147A74` (= `color/teal`) and `#E9B95F` (= `color/gold`); strokes `#0C3044` 1.5–1.8 px and `#FAF8F4` 2 px.

## 5. Other components on the page (not among the 14, listed for reference)

| Section or frame | Node | Variants |
|---|---|---|
| *Step 6 / Library extensions*: Responsive Header, Footer, Location Card, Gallery, Contact, Filter | `21:16819` | `Device` = Tablet / Mobile (Contact also `Access`) |
| *Workspace & Admin*: Workspace Header, AdminShell | `85:24891`, `85:24892` | `Locale` = EN / VI × `Width` = 1440 / 768 / 390 / 360 |
| ProjectNav, AdminNav | `85:24893`, `85:24894` | `Locale` × `Active` screen |
| *Web-aligned shell / Final*: Header and Footer per role | `107:15102` | role (guest, member, partner, staff, legal, admin) × EN / VI × 1440 / 768 / 390 / 360 |
| *M5 controls*: fixed-width buttons | `129:16375` | Primary / Secondary at fixed widths |

Variants, sizes and tokens of these were not read in detail.

## 6. Points to note for the code

- Raw colours inside Icon, Logo, Header, Footer and the icons of other sets equal `color/navy`, `color/teal`, `color/gold` and `color/ivory`, but are not bound to them in Figma.
- `color/border` is `#DDDCD4` in Light v4 and `#D9DFDD` in the two older collections.
- The guideline (`52:2009`) names radius 16 for large panels, but none of the 14 sets uses `dimension/16` as a radius.
