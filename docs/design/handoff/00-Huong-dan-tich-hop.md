# CINEMATCH · Hướng dẫn tích hợp giao diện cho backend
Team C · Bàn giao ngày 29/11/2026 · Next.js 14 App Router, React 18, Node 22.x

## 1. Lấy đúng phiên bản để phát triển
Mở terminal ở thư mục làm việc riêng, chạy từng dòng. Tài khoản GitHub cần quyền đọc repo. Commit dưới đây là main đã đối chiếu. Nếu main tiến thêm sau bàn giao, so sánh thay đổi của các page và handler liên quan trước khi rebase nhánh tích hợp.
```powershell
git clone https://github.com/namnt2005/CINEMATCH-DBIZ3.TeamC.git cinematch-ui
cd cinematch-ui
git switch -c integration/frontend-light-v4 704524ed900305102cd383e30969a7c255e8d07d
git rev-parse HEAD
node -v
npm ci
Copy-Item .env.example .env
npm test
npm run build
npm run dev
```
Dùng bản Node 22.x có node:sqlite. Chạy trên bản clone mới để lệnh sao chép tạo .env lần đầu. Mở http://localhost:3000. Bản ZIP 02 là trích nguồn để tra cứu ngoại tuyến gồm app, lib, screen specs và contracts M5. Clone đầy đủ cung cấp lockfile, scripts, migrations, seed và tests để chạy ứng dụng. Có thể lấy đúng cây nguồn tại https://github.com/namnt2005/CINEMATCH-DBIZ3.TeamC/archive/704524ed900305102cd383e30969a7c255e8d07d.zip .

## 2. Chọn môi trường dữ liệu
Khi đối chiếu bố cục và chạy test offline, để trống ba biến Supabase theo .env.example để dùng SQLite và seed CSV. Khi thử đăng nhập, storage và quyền thật, dùng project Supabase staging đã có schema và dữ liệu thử của nhóm. Đặt NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY và SUPABASE_SECRET_KEY theo môi trường. Biến cuối chỉ dành cho server. Chạy npm run check:supabase và npm run test:rls với cấu hình staging phù hợp theo hướng dẫn repo. Dùng tài khoản thử theo vai trò, ID project thuộc tài khoản và một project ngoài quyền để kiểm tra truy cập. Lấy thông tin đăng nhập và cấu hình riêng qua kênh của nhóm.

## 3. Tìm một màn từ Figma đến source
Mở [Figma tổng](https://www.figma.com/design/y5PnoEvUHpzoo80IiLC7zg) hoặc import bản .fig trong 01-Figma. Trang 01 – Design System chứa component và biến thể. Trang 02 – Screens & Handoff chứa frame theo mã SC, ngôn ngữ, chiều rộng và trạng thái. Dùng bản .fig ngày 28/11 làm mốc khi thiết kế online thay đổi. Ba PNG trong previews là tham khảo Light v4 đời trước. Asset minh họa phong cảnh dùng cho nhận diện thương hiệu, ảnh địa điểm lấy từ dữ liệu của màn.
 
Mở 03-Man-hinh.csv bằng Excel UTF-8, lọc mã SC. Cột Route cho biết URL cần chạy, cột Page cho biết file mở đầu, cột Import dẫn đến component hoặc hàm đọc dữ liệu. Đọc file đặc tả ở cùng dòng để xác định actor, thao tác và trạng thái lỗi. Tìm handler trong 04-API.csv rồi mở route.js để xem xác thực, dữ liệu vào, mã lỗi và cấu trúc phản hồi. Page đọc dữ liệu trên server có thể gọi thẳng lib/db. Giữ luồng đọc đang dùng. Với route động, thay [id], [slug], [docCode] bằng giá trị thật của staging.
 
## 4. Áp giao diện chung trước
Bắt đầu ở app/layout.js, app/components/site-header.js và site-footer.js. Giữ I18nProvider, locale, trạng thái session, kiểm tra vai trò, logout và tham số next. Áp khung nội dung tối đa 1200px, padding ngang 16px. Lấy màu, chữ, khoảng cách và biến thể control từ component trong file Figma tổng. Đặt asset dùng chung vào public/ của nhánh tích hợp và dùng đường dẫn gốc khi render. Với menu thu gọn, kiểm tra mở/đóng bằng bàn phím, focus quay về nút mở và đổi VI/EN tại trang đang xem. Kiểm tra ở 360, 390, 768 và 1440px trước khi nhân rộng.

## 5. Tích hợp theo luồng có thể kiểm thử độc lập
| Luồng | Điểm tích hợp | Thao tác nghiệm thu |
|---|---|---|
| Địa điểm | SC-15 dùng /locations/match. Theo nút kết quả sang /locations rồi mở chi tiết bằng slug. Giữ filter, điểm và lý do từ hệ thống. | Chạy một mô tả cảnh, thử danh sách rỗng, tiêu đề dài, ảnh thiếu và slug sai. Guest thấy lời mời đăng nhập ở liên hệ. Kiểm tra member với liên hệ đã xác minh. |
| Tài khoản và dự án | SC-05 thuộc nhóm SC-04. SC-11 là panel tại /projects?new=1. Tái sử dụng project-nav.js dưới app/projects/[id]/. | Mở /projects trong cửa sổ khách, kiểm tra next, đăng nhập staging và quay về project. Thử truy cập một project ngoài quyền. |
| Đối tác và yêu cầu | SC-24 dùng /requests trong luồng SC-25. Giữ project khi đi từ dự án sang yêu cầu. | Chọn đối tác trong dự án thử, gửi yêu cầu staging và kiểm tra đúng dự án trong hộp thư sau khi tải lại. |
| Kiểm tra nội dung | Màn công khai bắt đầu ở /pre-check. Màn trong dự án dùng /projects/[id]/content. | Kiểm tra dữ liệu đầu vào trống, kết quả hợp lệ, liên kết quay về đúng ngữ cảnh. |
| Hồ sơ M5 | SC-26 là documents, SC-27 là dossier, SC-28 là bilingual/[docCode], đều dưới /projects/[id]. Mở specs/009-m5-dossier/contracts/ trong ZIP 02. | Đi từ tổng quan sang bộ tài liệu và bản song ngữ. Giữ segment và docCode khi đổi màn hoặc tải lại. |
| Quản trị | Staff xem thông báo tỉnh ở /admin/notices. Đọc quyền trong handler trước khi hiển thị thao tác. | Guest và member không sử dụng được thao tác staff. Dùng staff staging thử thao tác hợp lệ và kiểm tra phản hồi sau khi tải lại. |

Với từng màn có page, sửa phần render và style ngay trong page hoặc component được import. Giữ ranh giới server/client và tên field đang gửi. Dùng cùng khoá trong lib/i18n/vi.json và en.json. Khi dựng các trạng thái đang tải, rỗng, lỗi và thành công, lấy trạng thái từ request thực. Chạy lại thao tác sau refresh để phát hiện giao diện chỉ cập nhật trong bộ nhớ.

## 6. Hai màn M5 cần giữ đúng thứ tự xử lý
**SC-26 · Tải tài liệu.** Mở documents/documents-client.js của project. Chọn PDF hoặc DOCX tối đa 25 MB, xin upload URL, PUT tệp lên URL được ký rồi mới ghi nhận phiên bản bằng POST documents. Nếu PUT thất bại, dừng trước POST và cho phép chọn lại. Làm mới danh sách sau khi ghi thành công. Kiểm tra đủ nhóm law/common/location, bốn trạng thái bằng chữ và segment xem trước ở chế độ chỉ đọc. Bản sao thông báo tỉnh dẫn sang SC-32. Thử tệp sai loại, vượt giới hạn và tải lại trang sau khi upload.
 
**SC-28 · Bản song ngữ.** Mở bilingual/[docCode]/draft-editor.js. Cột nguồn chỉ đọc, cột tiếng Việt cho phép sửa theo quyền. Từ 768px dùng hai cột. Thử cả dán văn bản và nhập DOCX tối đa 4 MB. Consent cho dịch vụ tính phí chỉ hiện khi cần và ban đầu bỏ chọn. Sau khi dừng gõ 2 giây, kiểm tra autosave. Mô phỏng lỗi lưu ở staging, kiểm tra nội dung đã gõ còn nguyên và retry đúng đoạn. Chỉ đoạn dịch máy có nội dung mới được hiệu đính. Sửa tiếp phải đưa trạng thái review về đúng quy tắc. Chỉ đối tác đã xác nhận với đủ hai chấp thuận NDA mới xác nhận toàn văn. Xuất PDF và kiểm tra watermark từng trang.

## 7. Phạm vi cần quyết định trước khi nối
SC-17, SC-18, SC-34, SC-38, SC-39, SC-40 và SC-41 chưa có page tương ứng trên main. Với mỗi mã, mở đặc tả ở CSV rồi chốt route, vai trò, dữ liệu và hành vi lỗi với backend trước khi bật liên kết. Đưa vào PR riêng khi đã có implementation. Email nhắc hạn và xuất lịch của countdown cũng còn ở mức đặc tả trong baseline này.
 
## 8. Chạy nghiệm thu và tạo Preview
1. Ghi kết quả ban đầu của npm test và npm run build trước thay đổi. Sau mỗi nhóm màn, chạy lại hai lệnh cùng npm run check:i18n. Nếu thất bại, ghi tên test, mã màn và bước tái hiện.
2. Tạo PR từ nhánh tích hợp. Trên Vercel Preview, đối chiếu commit của deployment với SHA của PR, cấu hình biến cho Preview và dùng dữ liệu staging. Mở cùng một route ở VI/EN trên bốn chiều rộng của Figma. Kiểm tra chữ dài, focus, tràn ngang, mục đang chọn, quay lại và refresh.
3. Với mỗi luồng có quyền, thử guest, người có quyền và người ngoài quyền trên cùng tài nguyên. Trong Network đối chiếu method, URL, payload và response với handler. Khi thấy 401, kiểm tra session và next. Khi gặp 404, kiểm tra slug, ID và quyền hiển thị. Nếu upload dở dang, xác định bước xin URL, PUT hay ghi nhận bị lỗi trước khi retry.
4. Ghi vào PR mã SC, route, SHA, URL Preview, vai trò và ngôn ngữ đã thử, kết quả test/build, ảnh desktop/mobile và lỗi còn mở. Chỉ đánh dấu đạt khi trạng thái sau refresh khớp backend. Nếu một nhóm màn gây hồi quy, revert commit giao diện của nhóm đó và chạy lại phép thử tương ứng trên Preview.

## 9. Bằng chứng tại thời điểm bàn giao
GitHub main đã xác nhận ở 704524e. Figma online có ba trang References & UX, Design System, Screens & Handoff. Đã đọc metadata trang bàn giao và kiểm tra tính toàn vẹn archive .fig xuất ngày 28/11. Báo cáo cấu trúc đính kèm của ngày 28/11 ghi 390 frame và 2.850 liên kết. Ngày 29/11, Vercel /locations trả danh sách có Mù Cang Chải, Đồng Văn và Phong Nha. /projects chuyển khách đến /login?next=%2Fprojects. Chưa xác minh SHA của deployment, luồng sau đăng nhập hay kết quả build/test sau tích hợp. Các bước ở mục 8 dành cho bản code sau khi áp thiết kế.

