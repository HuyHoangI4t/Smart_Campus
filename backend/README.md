# Smart Campus Backend

Backend là lớp API và realtime dùng chung cho ứng dụng di động và cổng quản trị. Hệ thống được xây dựng bằng Node.js, Express, MySQL và Socket.IO; các dịch vụ đồng bộ, tin tức và chatbot nằm trong `src/services/`.

## 1. Vai trò trong hệ thống

- Nhận yêu cầu REST từ mobile và admin.
- Xác thực tài khoản, kiểm tra quyền quản trị và cung cấp dữ liệu theo tài khoản.
- Lưu dữ liệu ứng dụng trong MySQL.
- Đồng bộ điểm, thời khóa biểu và nội dung trường theo cơ chế của từng dịch vụ.
- Phát sự kiện realtime cho SOS, phản ánh, thông báo và thống kê liên quan.
- Cung cấp tài liệu API bằng Swagger UI.

## 2. Kiến trúc xử lý yêu cầu

```text
Client (Mobile / Admin)
        │ REST / Socket.IO
        ▼
Express server
  ├─ CORS, headers, body parser, activity logging
  ├─ Routes
  ├─ Middleware xác thực / phân quyền
  └─ Controllers
        │
        ├─ Services nghiệp vụ ──► MySQL
        ├─ News / Sync services ─► Cổng thông tin trường
        └─ RAG services ─────────► MySQL vector store / Gemini
```

Các API được mount dưới `/api/auth`, `/api/student`, `/api/campus`, `/api/general`, `/api/admin`, `/api/news` và `/api/chat`.

## 3. Các nhóm API

| Prefix | Chức năng và route tiêu biểu |
|---|---|
| `/api/auth` | `POST /register`, `/register-verify`, `/login`, `/logout`, `/forgot-password`, `/verify-otp`, `/reset-password`; `GET /me`, `/profile`; `PUT /change-password`. |
| `/api/student` | `GET/POST /grades`, `GET/POST /schedule`; CRUD `/schedule/custom`; đọc/cập nhật `/profile`. |
| `/api/campus` | Đọc `/map`, `/locations`, `/paths`, `/dashboard`; gửi `/feedback`, `/sos`; cấu hình `/feedback/config`, `/sos/config`; đọc thông báo. |
| `/api/general` | Danh sách/chi tiết thông báo; thao tác ghi yêu cầu quyền admin. |
| `/api/news` | Danh sách tin, thông báo, bài viết chi tiết, proxy ảnh và tải tài liệu đính kèm. |
| `/api/chat` | `POST /ask` và `GET /suggestions`. Endpoint hỏi đáp có giới hạn tốc độ trong bộ nhớ của tiến trình. |
| `/api/admin` | Dashboard; quản lý users, notifications, feedback, SOS, locations và paths. Toàn bộ router yêu cầu Bearer token và role `admin`. |
| `/api/health`, `/api/cron` | Trạng thái API/MySQL/đồng bộ; kích hoạt đồng bộ thủ công. |

Danh sách và schema chi tiết được mô tả tại `src/routes/` và `src/config/swagger.js`. Truy cập `/api-docs` khi server chạy.

## 4. Dữ liệu và đồng bộ

### 4.1. MySQL

`src/database/schema/` định nghĩa 13 bảng, được ghép qua `src/database/schema/index.js` và tạo qua `src/database/tables.js`:

| Bảng | Nội dung |
|---|---|
| `users` | Tài khoản, hồ sơ và vai trò. |
| `map_locations`, `campus_paths` | Điểm bản đồ và đường đi nội bộ. |
| `student_schedules`, `student_grades` | Lịch học và điểm học tập. |
| `news_cache` | Tin tức/thông báo đã đồng bộ. |
| `feedback`, `sos_alerts`, `notifications` | Tương tác, sự cố và nội dung gửi tới ứng dụng. |
| `password_resets`, `registration_otps` | Quy trình xác minh OTP. |
| `activity_logs` | Nhật ký một số yêu cầu API. |
| `campus_knowledge` | Kho tri thức và embeddings cho chatbot. |

`vectorDbService.js` nạp, đồng bộ và truy xuất nội dung/embedding; DDL của bảng thuộc module schema `system.js`. Khi backend khởi động, database được kiểm tra/tạo, schema và seeders được chạy nếu cấu hình MySQL cho phép.

Email tài khoản có unique index để tránh nhiều tài khoản dùng chung địa chỉ đăng nhập. Nếu database cũ có email trùng, migration sẽ dừng và báo lỗi; cần xử lý bản ghi trùng trước khi khởi động lại, không tự xóa dữ liệu.

### 4.2. Đồng bộ dữ liệu học tập

`studentSyncService.js` lấy điểm và lịch học từ cổng trường, chuẩn hóa dữ liệu và lưu vào MySQL.

- Cache điểm có TTL 12 giờ; lịch có TTL 24 giờ.
- Hàng đợi giới hạn số yêu cầu đồng thời tới nguồn dữ liệu.
- Các yêu cầu đồng thời cho cùng sinh viên/dữ liệu có thể chia sẻ cùng một Promise đang chạy để tránh đồng bộ trùng lặp.
- Cơ chế đồng bộ cần được xem xét lại nếu nguồn ngoài đổi cấu trúc hoặc không phản hồi.

### 4.3. Cron và tin tức

`cronService.js` cấu hình đồng bộ tự động lúc 06:00, 12:00 và 18:00 theo `Asia/Ho_Chi_Minh`; ngoài ra có một lần chạy khởi tạo sau khi server bắt đầu và endpoint chạy thủ công.

`newsService.js` lấy dữ liệu tin tức/thông báo từ nguồn trường, thử RSS và có luồng đọc HTML thay thế. Các API news hỗ trợ danh sách, bài viết chi tiết, proxy ảnh và tải tài liệu đính kèm.

### 4.4. Chatbot và vector store

`ragService.js` điều phối luồng trả lời. Các phần xử lý ngữ cảnh sinh viên, phản hồi/định dạng và tiện ích văn bản được tách thành các module riêng trong `src/services/`. `vectorDbService.js` chuẩn bị dữ liệu và tìm tài liệu gần với câu hỏi; `GEMINI_API_KEY` được dùng cho Gemini generation/embedding khi khả dụng.

Không gửi khóa API hoặc dữ liệu sinh viên vào log hay tài liệu công khai. Phạm vi dữ liệu đưa vào prompt cần tiếp tục được rà soát cùng yêu cầu quyền riêng tư của dự án.

## 5. Realtime

Server khởi tạo Socket.IO trên cùng HTTP server. Các controller phát sự kiện khi dữ liệu thay đổi, bao gồm:

- `new_sos`, `sos_status_changed`, `sos_deleted`
- `new_feedback`, `feedback_status_changed`, `feedback_deleted`
- `notification_created`, `notification_updated`, `notification_deleted`, `notifications_changed`
- `stats_update`, `activity_update`

Client phải đăng ký đúng tên sự kiện và vẫn xử lý được trường hợp mất kết nối hoặc dữ liệu realtime chưa đến.

## 6. Bảo mật và cấu hình

### Biến môi trường

Tạo `backend/.env` từ `.env.example`, sau đó cấu hình:

| Nhóm | Biến |
|---|---|
| Server | `PORT`, `NODE_ENV` |
| Database | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL` |
| Xác thực | `JWT_SECRET`, `ADMIN_DEFAULT_PASSWORD` |
| Truy cập chéo | `CORS_ORIGIN` |
| Email OTP | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` |
| AI | `GEMINI_API_KEY` |

Các giá trị trong `.env.example` là placeholder. Dùng secret riêng cho từng môi trường, không đưa `.env` vào Git và không triển khai với cấu hình mặc định chưa được rà soát.

### Các cơ chế hiện có

- Admin router áp dụng middleware xác thực Bearer token và kiểm tra role `admin`.
- Mật khẩu seed được hash bằng `bcryptjs`.
- Server thêm một số HTTP security headers, cấu hình CORS và giới hạn kích thước body JSON/form.
- Ghi nhật ký một số request API theo batch để giảm số lần ghi lẻ vào database.

Các cơ chế này không thay thế việc cấu hình HTTPS, CORS allowlist, secrets, kiểm soát truy cập và kiểm thử bảo mật trước triển khai.

## 7. Cài đặt và chạy

Yêu cầu Node.js 18+, MySQL đang chạy và các thông số kết nối hợp lệ.

```powershell
cd backend
npm install
Copy-Item .env.example .env
# Cập nhật các biến trong .env
npm run dev
```

Lệnh chạy:

```powershell
npm run dev    # nodemon
npm start      # node src/server.js
```

Địa chỉ mặc định:

- API: `http://localhost:5000`
- Tài liệu: `http://localhost:5000/api-docs`
- Health check: `http://localhost:5000/api/health`
- Trạng thái đồng bộ: `GET /api/cron/status`
- Chạy đồng bộ: `POST /api/cron/sync`

Backend có thể tiếp tục chạy khi khởi tạo MySQL thất bại; cần kiểm tra log và `/api/health` để xác nhận trạng thái sẵn sàng.

## 8. Cấu trúc mã nguồn

```text
src/
├── server.js
├── config/                 # MySQL, khởi tạo DB, Swagger
├── database/
│   ├── schema/             # DDL 13 bảng, chia theo domain
│   ├── migrations/         # Migration lặp an toàn cho schema legacy
│   ├── tables.js           # Tạo bảng và điều phối migration
│   ├── schema_full.sql     # DDL tổng hợp 13 bảng
│   ├── seedData.js         # Dữ liệu nền khuôn viên
│   └── seeders.js          # Seed dữ liệu nền tảng
├── middlewares/            # Xác thực và phân quyền
├── models/                 # Truy cập dữ liệu mức model
├── routes/                 # Định nghĩa API
├── controllers/            # Xử lý HTTP và điều phối
└── services/
    ├── cronService.js
    ├── gradeService.js
    ├── newsService.js
    ├── scheduleService.js
    ├── studentService.js
    ├── studentScheduleUtils.js
    ├── studentSyncService.js
    ├── ragService.js
    ├── ragResponseService.js
    ├── ragStudentContextService.js
    ├── ragTextUtils.js
    └── vectorDbService.js
```

## 9. Kiểm thử

Chạy nhóm kiểm thử lịch học:

```powershell
npm run test:schedule
```

Kiểm thử helper migration database:

```powershell
cd ..
node tests/database/test_schema_helpers.js
```

Chạy toàn bộ các nhóm từ repository root:

```powershell
cd ..
node tests/run_all.js
```

Các kiểm thử hiện là script Node.js, không phải Jest/Vitest; một số luồng tích hợp cần database, cấu hình dịch vụ hoặc nguồn dữ liệu phù hợp để xác minh ngoài phạm vi unit script.
