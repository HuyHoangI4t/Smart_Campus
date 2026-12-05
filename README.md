# Smart Campus — Hệ thống hỗ trợ sinh viên và quản trị khuôn viên

Smart Campus là hệ thống đa nền tảng phục vụ hoạt động học tập và vận hành khuôn viên tại Trường Đại học Tây Nguyên. Dự án gồm ứng dụng di động cho sinh viên, cổng quản trị web và backend API dùng chung.

Tài liệu này được tổ chức để vừa giới thiệu sản phẩm, vừa làm cơ sở tổng hợp nội dung cho báo cáo dự án. Chi tiết từng phân hệ được trình bày trong [README Frontend](frontend/README.md), [README Backend](backend/README.md) và [README Admin](admin/README.md).

## 1. Bối cảnh và mục tiêu

Thông tin học tập, thông báo, bản đồ khuôn viên và các kênh hỗ trợ thường nằm ở nhiều nơi khác nhau. Smart Campus tập hợp những nhu cầu này vào một hệ thống có thể truy cập từ điện thoại và cổng quản trị.

Mục tiêu chính:

- Giúp sinh viên tra cứu lịch học, điểm, tin tức và thông báo trên một ứng dụng.
- Hỗ trợ tìm địa điểm và tuyến đi bộ trong khuôn viên.
- Tạo kênh tiếp nhận phản ánh và gửi yêu cầu SOS.
- Cung cấp giao diện quản trị để theo dõi, cập nhật dữ liệu và xử lý yêu cầu.
- Đồng bộ dữ liệu giữa ứng dụng, backend và cơ sở dữ liệu; phát một số cập nhật qua Socket.IO.

## 2. Đối tượng sử dụng

| Vai trò | Mục đích sử dụng |
|---|---|
| Khách | Xem các nội dung công khai được cho phép, chẳng hạn trang chủ, tin tức và bản đồ. |
| Sinh viên | Tra cứu dữ liệu cá nhân, sử dụng tiện ích học tập, gửi phản ánh và SOS. |
| Quản trị viên | Quản lý tài khoản, dữ liệu khuôn viên, thông báo, phản ánh và cảnh báo SOS. |

Các màn hình có dữ liệu cá nhân hoặc thao tác ghi dữ liệu phụ thuộc vào trạng thái đăng nhập và quyền tương ứng.

## 3. Phạm vi chức năng

### 3.1. Ứng dụng di động (`frontend/`)

- **Tài khoản:** đăng nhập, đăng ký và xác minh OTP, khôi phục mật khẩu, hồ sơ và cài đặt.
- **Trang chủ:** thông tin tổng quan, điểm, lịch học sắp tới, tin tức và thông báo.
- **Thời khóa biểu:** xem lịch theo tuần/ngày và quản lý các mục lịch cá nhân được hỗ trợ. Thẻ lịch kế tiếp trên Home phân biệt trạng thái đang học, sắp tới và không có lịch; loại trừ Thứ Bảy, Chủ Nhật và tìm lớp tiếp theo ở các tuần sau.
- **Bảng điểm:** xem điểm học phần, tổng kết GPA, tín chỉ và công cụ mô phỏng mục tiêu GPA.
- **Bản đồ:** xem các địa điểm, định vị khi được cấp quyền và tìm tuyến đường trong khuôn viên. Phần Leaflet được nạp trì hoãn để giảm công việc lúc mở tab.
- **Tin tức và thông báo:** xem danh sách, nội dung chi tiết và tài liệu đính kèm khi nguồn có cung cấp.
- **TTN Smart Bot:** hỏi đáp dựa trên nội dung hệ thống, dữ liệu được cung cấp cho phiên hỏi đáp và dịch vụ AI đã cấu hình.
- **Phản ánh và SOS:** gửi yêu cầu, xem trạng thái hoặc nhận cập nhật khi backend phát sự kiện.
- **Android Widgets:** lịch học, điểm số và lối tắt SOS trên màn hình chính Android.

### 3.2. Cổng quản trị (`admin/`)

- Dashboard gồm số liệu tổng quan, biểu đồ và hoạt động gần đây.
- Tìm kiếm, lọc và quản lý tài khoản người dùng.
- Quản lý địa điểm, tuyến đường và bản đồ khuôn viên.
- Theo dõi, cập nhật trạng thái và xử lý cảnh báo SOS.
- Soạn, chỉnh sửa và xóa thông báo gửi tới ứng dụng.
- Tiếp nhận, xem chi tiết và cập nhật trạng thái phản ánh.

### 3.3. Backend (`backend/`)

- Cung cấp REST API cho ứng dụng di động và cổng quản trị.
- Lưu dữ liệu nghiệp vụ trong MySQL.
- Đồng bộ một số dữ liệu từ cổng thông tin trường và lưu bản sao trong cơ sở dữ liệu.
- Phát sự kiện realtime qua Socket.IO cho các thay đổi cần cập nhật nhanh.
- Cung cấp dịch vụ chatbot, trạng thái hệ thống và tài liệu API Swagger.

## 4. Kiến trúc tổng thể

```text
┌──────────────────────┐       REST / Socket.IO       ┌────────────────────────┐
│  Ứng dụng sinh viên  │ ◄──────────────────────────► │                        │
│  Expo / React Native │                               │  Backend API           │
└──────────────────────┘                               │  Express / Socket.IO   │
                                                       │                        │
┌──────────────────────┐       REST / Socket.IO       │  Services và đồng bộ   │
│  Web Admin           │ ◄──────────────────────────► │  dữ liệu                │
│  React / Vite        │                               └───────────┬────────────┘
└──────────────────────┘                                           │
                                                        ┌───────────┴────────────┐
                                                        │ MySQL                  │
                                                        │ Dữ liệu hệ thống/cache │
                                                        └────────────────────────┘
                                                           ▲                ▲
                                                           │                │
                                                Cổng thông tin trường   Gemini API*
```

`*` Gemini chỉ được sử dụng khi cấu hình khóa API. Backend còn phụ thuộc vào khả năng truy cập MySQL, SMTP và nguồn nội dung bên ngoài tương ứng với chức năng được sử dụng.

### Các lớp chính

1. **Giao diện:** Expo Router ở mobile; React và Vite ở admin.
2. **Tích hợp API:** các service phía client xử lý gọi REST, token, cache cục bộ và kết nối Socket.IO.
3. **Backend:** Express routes nhận yêu cầu, controller điều phối và service xử lý nghiệp vụ.
4. **Lưu trữ/tích hợp:** MySQL cho dữ liệu ứng dụng; dịch vụ đồng bộ nội dung trường và dịch vụ Gemini cho các luồng AI đã cấu hình.

## 5. Các luồng nghiệp vụ tiêu biểu

### 5.1. Tra cứu lịch học và chỉ đường

1. Ứng dụng lấy lịch từ API theo tài khoản hoặc dữ liệu đã lưu.
2. Home xác định lớp đang diễn ra hoặc lớp sắp tới trong các ngày học.
3. Khi người dùng chọn chỉ đường, ứng dụng mở bản đồ và định tuyến tới vị trí phù hợp nếu dữ liệu phòng/tòa nhà có thể ánh xạ.

### 5.2. Gửi và xử lý SOS

1. Sinh viên gửi nội dung sự cố và tọa độ nếu thiết bị cung cấp được vị trí.
2. Backend lưu cảnh báo và phát sự kiện SOS.
3. Admin nhận cảnh báo, xem vị trí trên bản đồ và cập nhật trạng thái xử lý.
4. Ứng dụng nhận sự kiện trạng thái khi còn kết nối realtime.

### 5.3. Đồng bộ dữ liệu học tập và tin tức

1. Backend đọc dữ liệu từ các nguồn ngoài được cấu hình.
2. Dữ liệu được chuẩn hóa và lưu vào MySQL/cache.
3. Client gọi API để hiển thị; chính sách cache giúp hạn chế các lần tải lặp lại.

### 5.4. Hỏi đáp với Smart Bot

1. Client gửi câu hỏi và ngữ cảnh được cho phép.
2. Backend phân tích yêu cầu, truy xuất ngữ cảnh liên quan và gọi dịch vụ AI nếu cấu hình khả dụng.
3. Backend trả kết quả để client hiển thị nội dung, câu hỏi gợi ý hoặc hành động liên quan.

## 6. Công nghệ sử dụng

| Phân hệ | Công nghệ chính |
|---|---|
| Mobile | React Native 0.81, Expo SDK 54, TypeScript, Expo Router, AsyncStorage, WebView, Socket.IO Client, Android Widgets |
| Admin | React 19, Vite 8, Tailwind CSS 4, Chart.js, Leaflet, Socket.IO Client |
| Backend | Node.js, Express 4, MySQL2, Socket.IO, Axios, Cheerio, node-cron, Nodemailer |
| Lưu trữ | MySQL/InnoDB, bộ nhớ đệm trong ứng dụng và AsyncStorage phía mobile |
| AI | Gemini generative model và `gemini-embedding-001` khi có cấu hình khóa API |
| Tài liệu API | Swagger UI / OpenAPI |
| Kiểm thử | Các script JavaScript chạy bằng Node.js trong `tests/` |

Phiên bản cụ thể được khai báo trong các `package.json` của từng phân hệ.

## 7. Mô hình dữ liệu

Toàn bộ 13 bảng được tạo từ `backend/src/database/tables.js`; `vectorDbService.js` nạp và đồng bộ nội dung vào `campus_knowledge`.

| Bảng | Vai trò |
|---|---|
| `users` | Tài khoản sinh viên và quản trị viên. |
| `map_locations` | Địa điểm, tòa nhà và tọa độ khuôn viên. |
| `campus_paths` | Các đoạn đường/tọa độ dùng cho mạng lưới đi bộ. |
| `student_schedules` | Lịch chính khóa và lịch cá nhân. |
| `student_grades` | Kết quả học phần và thông tin điểm. |
| `news_cache` | Tin tức và thông báo được lưu đệm. |
| `feedback` | Phản ánh và trạng thái xử lý. |
| `sos_alerts` | Cảnh báo SOS và tọa độ liên quan. |
| `notifications` | Thông báo do hệ thống phát hành. |
| `password_resets` | Thông tin xác minh và đặt lại mật khẩu. |
| `registration_otps` | Thông tin xác minh đăng ký. |
| `activity_logs` | Nhật ký hoạt động API. |
| `campus_knowledge` | Tài liệu và embedding phục vụ truy xuất tri thức chatbot. |

Việc khởi tạo database và seed dữ liệu được thực hiện bởi backend khi khởi động, nếu cấu hình MySQL cho phép. Dữ liệu mẫu và dữ liệu mặc định được khai báo trong `backend/src/database/seedData.js`.

## 8. Nhóm API

| Prefix | Chức năng chính |
|---|---|
| `/api/auth` | Đăng nhập, đăng ký, OTP, hồ sơ và đổi/đặt lại mật khẩu. |
| `/api/student` | Bảng điểm, thời khóa biểu tùy chỉnh và hồ sơ sinh viên. |
| `/api/campus` | Bản đồ, tuyến đường, dashboard sinh viên, phản ánh, SOS và cấu hình liên quan. |
| `/api/general` | Thông báo chung. |
| `/api/news` | Danh sách, chi tiết bài viết, proxy ảnh và tải tệp đính kèm. |
| `/api/chat` | Hỏi đáp và câu hỏi gợi ý cho TTN Smart Bot. |
| `/api/admin` | Dashboard quản trị và CRUD người dùng, thông báo, phản ánh, SOS, địa điểm, tuyến đường. |
| `/api/health`, `/api/cron` | Kiểm tra dịch vụ, trạng thái đồng bộ và kích hoạt đồng bộ thủ công. |

Tài liệu endpoint được cung cấp tại `/api-docs` khi backend đang chạy.

## 9. Cấu trúc repository

```text
LTDDDNT/
├── frontend/                 # Ứng dụng Expo / React Native
│   ├── app/                  # Các route màn hình theo Expo Router
│   ├── src/features/         # Nghiệp vụ theo tính năng
│   ├── src/services/         # API, cache, Socket.IO, notification, widget
│   └── src/widgets/          # Các Android Home Screen Widgets
├── admin/                    # React Admin Portal
│   ├── src/features/         # Dashboard, users, locations, notifications, feedback
│   └── server.js             # Express phục vụ bản build
├── backend/                  # REST API, realtime và đồng bộ
│   └── src/
│       ├── routes/
│       ├── controllers/
│       ├── services/
│       ├── database/
│       │   ├── schema/     # Định nghĩa 13 bảng theo domain
│       │   └── migrations/
│       └── middlewares/
├── tests/                    # Script kiểm thử theo nhóm
├── start_all.bat             # Mở các tiến trình phát triển trên Windows
├── run.bat
└── MO_TA_CHUC_NANG_TOAN_UNG_DUNG.md
```

## 10. Cài đặt và chạy local

### Yêu cầu

- Node.js phiên bản 18 trở lên.
- MySQL 8 hoặc phiên bản tương thích với schema.
- npm.
- Android Studio/Expo Go nếu chạy trên Android; điện thoại và máy phát triển cần truy cập được backend trong mạng LAN.

### 10.1. Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
# Chỉnh DB_*, JWT_SECRET, SMTP_* và GEMINI_API_KEY theo môi trường
npm run dev
```

Backend mặc định chạy ở cổng `5000`. Kiểm tra tại `http://localhost:5000/api/health`; Swagger ở `http://localhost:5000/api-docs`.

### 10.2. Admin

```powershell
cd admin
npm install
Copy-Item .env.example .env
# Với npm start, cấu hình API_URL trong admin/.env
npm run dev
```

Vite dev mặc định dùng cổng `5001`. Để kiểm tra bản production:

```powershell
npm run build
npm start
```

`npm start` dùng `admin/server.js` và phục vụ bản build; nếu `dist/index.html` chưa tồn tại, server sẽ gọi lệnh build.

### 10.3. Mobile

```powershell
cd frontend
npm install
npm run mode:dev
npx expo start --go
```

Trong Expo Go trên điện thoại thật, thiết bị cần cùng mạng với máy chạy backend. API dev trên web dùng `localhost:5000`; thiết bị Expo Go lấy host từ Metro khi có thể và có địa chỉ LAN dự phòng. Địa chỉ production được khai báo trong `frontend/src/services/get_IPv4.ts`.

### 10.4. Khởi chạy đồng thời trên Windows

Sau khi đã cài dependencies, cấu hình `.env` và chạy MySQL, dùng `start_all.bat` để mở backend, admin và Expo trong Windows Terminal. Có thể chạy từng phân hệ riêng để xem log và xử lý lỗi.

## 11. Cấu hình môi trường

Không commit `.env` hoặc khóa dịch vụ vào repository. Các tệp `.env.example` chỉ là mẫu cấu hình.

| Phân hệ | Biến quan trọng |
|---|---|
| Backend | `PORT`, `NODE_ENV`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL`, `JWT_SECRET`, `ADMIN_DEFAULT_PASSWORD`, `CORS_ORIGIN`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `GEMINI_API_KEY` |
| Admin | `API_URL` dùng cho Vite/dev server và server production; `VITE_API_URL` cũng được client hỗ trợ làm biến thay thế |
| Mobile | Cấu hình URL API phát triển/production trong `src/services/get_IPv4.ts` |

## 12. Kiểm thử và kiểm tra chất lượng

Chạy từ thư mục gốc:

```powershell
node tests/run_all.js
```

Chạy riêng từng nhóm:

```powershell
node tests/database/test_schema_helpers.js
node tests/schedule/run_all_tests.js
node tests/apk_fixes/run_apk_tests.js
node tests/map/test_lazy_map_startup.js
node tests/widgets/test_widget_data.js
node tests/home/test_home_next_class.js
```

Kiểm tra mobile và build admin:

```powershell
cd frontend
npx tsc --noEmit
npm run lint

cd ..\admin
npm run build
```

Các kiểm thử hiện được tổ chức dưới dạng script Node.js; repository chưa dùng một test runner thống nhất có báo cáo coverage như Jest/Vitest/Detox.

## 13. Giới hạn và lưu ý triển khai

- Lịch, điểm và tin tức phụ thuộc khả năng truy cập, cấu trúc và chính sách của các nguồn dữ liệu bên ngoài; thay đổi ở nguồn có thể yêu cầu cập nhật bộ phân tích.
- Gửi email OTP cần SMTP hợp lệ. Chức năng sinh câu trả lời AI cần khóa Gemini và có thể bị ảnh hưởng bởi giới hạn/quyền truy cập dịch vụ.
- Bản đồ và định vị phụ thuộc dữ liệu tọa độ, quyền vị trí và khả năng tải tài nguyên bản đồ.
- Android Widgets cần môi trường Android/native phù hợp; Expo Go không thay thế đầy đủ kiểm tra trên bản build native.
- Cần thay đổi các giá trị cấu hình mặc định và giới hạn CORS trước khi triển khai môi trường chia sẻ/production.

## 14. Gợi ý bố cục báo cáo dự án

1. Bối cảnh, vấn đề và lý do chọn đề tài.
2. Mục tiêu, phạm vi và đối tượng sử dụng.
3. Khảo sát yêu cầu và mô tả chức năng.
4. Kiến trúc tổng thể, sơ đồ luồng dữ liệu và công nghệ.
5. Thiết kế cơ sở dữ liệu và API.
6. Thiết kế, cài đặt các phân hệ mobile, backend và admin.
7. Các luồng minh họa: tra cứu lịch/chỉ đường, SOS, phản ánh, chatbot.
8. Kiểm thử, kết quả, giới hạn và hướng phát triển.

## 15. Tài liệu theo phân hệ

- [Frontend — ứng dụng di động](frontend/README.md)
- [Backend — API và dịch vụ](backend/README.md)
- [Admin — cổng quản trị](admin/README.md)
- [Mô tả chức năng toàn ứng dụng](MO_TA_CHUC_NANG_TOAN_UNG_DUNG.md)
