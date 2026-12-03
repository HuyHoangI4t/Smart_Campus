# 🚀 Smart Campus Backend API Server (LTDDDNT)

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express.js-4.21-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/MySQL-8.0-4479A1?style=for-the-badge&logo=mysql&logoColor=white" alt="MySQL" />
  <img src="https://img.shields.io/badge/Socket.io-4.8-010101?style=for-the-badge&logo=socketdotio&logoColor=white" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/Gemini_AI-Vector_RAG-8E75C2?style=for-the-badge&logo=google&logoColor=white" alt="Gemini AI" />
  <img src="https://img.shields.io/badge/Swagger-OpenAPI_3.0-85EA2D?style=for-the-badge&logo=swagger&logoColor=black" alt="Swagger" />
</p>

Máy chủ Backend API cho hệ thống **Smart Campus Đại học Tây Nguyên (TNU)**, xây dựng trên **Node.js + Express.js + MySQL 8.0**, tích hợp **Socket.IO Realtime**, **Cron Sync**, **TTN Web Scraper**, và **TTN Smart Bot RAG AI**.

---

## 📌 1. Kiến trúc & Tính năng cốt lõi

### 🗄️ 1. Tự động Khởi tạo Database & Seeders (`src/database/`)
- Tự động tạo database (nếu chưa có) và khởi tạo toàn bộ **13 bảng MySQL**:
  - **12 bảng trong `tables.js`:** `users`, `map_locations`, `campus_paths`, `student_schedules`, `student_grades`, `news_cache`, `feedback`, `sos_alerts`, `notifications`, `password_resets`, `registration_otps`, `activity_logs`.
  - **1 bảng tri thức RAG trong `vectorDbService.js`:** `campus_knowledge` (lưu nội dung và vector embeddings từ `gemini-embedding-001`).
- Tự động nạp sẵn (`seeders.js` & `seedData.js`): Tài khoản Admin mặc định, **40 địa điểm khuôn viên chuẩn hóa**, và **25 tuyến đường đi bộ nội khu**.

### 🛡️ 2. Đồng bộ Cổng trường, Rate Limiting & Data Safety
- **Cache TTL thông minh (`studentSyncService.js`, `studentController.js`):** Bảng điểm (`12 giờ`), Thời khóa biểu (`24 giờ`), giúp phản hồi tức thì từ MySQL và giảm tải cho cổng `www.ttn.edu.vn`.
- **Hàng đợi Rate Limiter (FIFO) & In-Flight Deduplication:** Khống chế tối đa **3 request** đồng thời tới trường, giãn cách **200ms**, và gộp các yêu cầu trùng MSSV đang chạy.
- **Cron Batch Sync (`cronService.js`):** Đồng bộ tự động 3 khung giờ **`06:00, 12:00, 18:00` (Asia/Ho_Chi_Minh)** + khởi tạo cache lúc khởi động (`INITIAL_STARTUP_CACHE`).
- **Tin tức & Thông báo TTN (`newsService.js`):**
  - Chính sách **Zero Mock Data** (`FALLBACK_ANNOUNCEMENTS = []`, `FALLBACK_NEWS = []`).
  - Thử RSS ở chế độ an toàn (không bắn cảnh báo 404 khi cổng trường khóa `?format=feed`), sau đó **tự động chuyển sang cào HTML danh mục chính thức** (`svthongbao?limit=20`, `mthongbao/thongbaosv?limit=20`, `mthongbao/tintuc?limit=20`), chuẩn hóa ngày tiếng Việt/slug URL TTN và làm giàu chi tiết (tóm tắt, ảnh gốc, tệp đính kèm PDF/DOCX).
- **Data Pruning & Keep-Alive:** Xóa lịch chính khóa cũ hơn `45 ngày` (giữ nguyên 100% lịch tự tạo `is_custom = 1`) và ping `SELECT 1` mỗi 10 phút giữ kết nối MySQL ổn định.

### 🤖 3. TTN Smart Bot RAG Engine (`ragService.js` + `vectorDbService.js`)
- Kết hợp **Vector Similarity Search** (MySQL `campus_knowledge`), **Google Gemini REST API** (`gemini-2.5-flash` / `gemini-3.5-flash-lite`) và **Rule Engine dự phòng tốc độ cao**.
- Tự động tổng hợp toàn bộ ngữ cảnh thực tế từ MySQL theo từng câu hỏi:
  - Dữ liệu cá nhân sinh viên (`users`, `student_schedules`, `student_grades`, `feedback`, `sos_alerts`, học phí thực tế, điểm từng môn, dự báo mục tiêu A full).
  - Tin tức & thông báo mới nhất từ `news_cache` → đính kèm object `article` chuẩn để app hiển thị **thẻ Xem tin + Mở link gốc + File đính kèm PDF**.
  - Thông báo nội bộ (`notifications`), địa điểm bản đồ (`map_locations`) và khung giờ tiết học ĐH Tây Nguyên.

### ⚡ 4. Realtime Socket.IO, Bảo mật & Activity Batching (`server.js`)
- Phát sự kiện Socket.IO khi có **Phản hồi mới** (`new_feedback`), **Cảnh báo SOS** (`new_sos`), cập nhật trạng thái xử lý và **Chỉnh sửa bản đồ/đường đi**.
- Ghi nhận lượt tương tác (`activity_logs`) theo cơ chế Micro-Batch Queue để không gây nghẽn MySQL.
- Tích hợp Swagger UI trực tiếp tại `GET /api-docs` (truy cập `/` tự chuyển hướng HTTP 302 sang `/api-docs`).

---

## 🛠️ 2. Cài đặt & Khởi chạy

### Bước 1: Cài đặt dependencies
```bash
cd backend
npm install
```

### Bước 2: Cấu hình `.env`
Sao chép [`.env.example`](.env.example) thành `.env` và điền thông số:

```dotenv
PORT=5000
NODE_ENV=development

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=smartcampus
DB_SSL=false

JWT_SECRET=your_super_secret_jwt_key_here_change_in_production
ADMIN_DEFAULT_PASSWORD=admin123
CORS_ORIGIN=*

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password

GEMINI_API_KEY=your_gemini_api_key
```

### Bước 3: Khởi động Server
```bash
# Phát triển (tự reload với nodemon):
npm run dev

# Sản xuất:
npm start
```

### Đường dẫn kiểm tra nhanh
- **API Health:** `GET http://localhost:5000/api/health`
- **Swagger Docs:** `GET http://localhost:5000/api-docs`
- **Cron Status / Trigger:** `GET http://localhost:5000/api/cron/status` • `POST http://localhost:5000/api/cron/sync`

---

## 📋 3. Danh sách Nhóm API Endpoints

| Nhóm | Endpoint tiêu biểu | Mô tả |
|:---|:---|:---|
| **Auth** (`/api/auth`) | `POST /register`, `/register-verify`, `/login`, `/logout`, `/forgot-password`, `/verify-otp`, `/reset-password`; `GET /me`, `/profile`; `PUT /change-password` | Xác thực JWT, đăng ký & khôi phục mật khẩu OTP Email |
| **Student** (`/api/student`) | `GET/POST /grades`, `/grades/:mssv`, `/schedule`, `/schedule/:mssv`; `POST /schedule/custom`; `PUT/DELETE /schedule/custom/:id`; `GET/PUT /profile` | Bảng điểm, TKB, lịch cá nhân tự tạo, hồ sơ & Avatar |
| **Campus** (`/api/campus`) | `GET /map`, `/locations`, `/paths`, `/dashboard`, `/feedback/config`, `/sos/config`; `POST /feedback`, `/sos`; `GET/POST/DELETE /notifications` | Địa điểm, tuyến đường, Dashboard, Phản ánh, SOS & Thông báo |
| **General** (`/api/general`) | `GET /notifications`, `/notifications/:id`; `POST /notifications`, `DELETE /notifications/:id` | API thông báo chung (tạo/xóa yêu cầu JWT Admin) |
| **News** (`/api/news`) | `GET /`, `/announcements`, `/tintuc`, `/article-detail`, `/image-proxy`, `/download-attachment` | Tin tức/Thông báo TTN, chi tiết bài viết, proxy ảnh & tải đính kèm |
| **Chat** (`/api/chat`) | `POST /ask` (rate limit 20 req/phút), `GET /suggestions` | Trợ lý AI TTN Smart Bot RAG |
| **Admin** (`/api/admin`) | `GET /stats`; CRUD `/users`, `/notifications`, `/locations`, `/paths`; `GET/PUT/DELETE /feedback`, `/sos`; `POST /locations/reset`, `/paths/reset` | API Quản trị viên (yêu cầu Bearer Token `role=admin`) |

---

## 📁 4. Cấu trúc Thư mục `backend/`

```text
backend/
├── .env.example
├── package.json
└── src/
    ├── server.js                         # Entry point Express + HTTP + Socket.IO + Cron + Activity Queue
    ├── config/
    │   ├── db.js                         # MySQL2 connection pool
    │   ├── initDb.js                     # Khởi tạo schema & seeders lúc boot
    │   └── swagger.js                    # Cấu hình OpenAPI 3.0 Swagger UI
    ├── middlewares/
    │   └── authMiddleware.js             # verifyToken & requireRole('admin')
    ├── models/
    │   └── userModel.js
    ├── database/
    │   ├── index.js                      # Database orchestrator
    │   ├── tables.js                     # DDL cho 12 bảng + safeAddColumn/Index/FK
    │   ├── seedData.js                   # Admin mặc định, 40 địa điểm, 25 tuyến đường, danh mục
    │   ├── seeders.js                    # Thực thi nạp & đồng bộ dữ liệu gốc
    │   └── schema_full.sql               # File SQL tham chiếu
    ├── controllers/                      # admin, auth, campus, general, news, student Controllers
    ├── routes/                           # admin, auth, campus, chat, general, news, student Routes
    └── services/
        ├── cronService.js                # Lịch đồng bộ 06:00, 12:00, 18:00 ICT
        ├── gradeService.js               # Quy đổi thang 4, tính GPA tích lũy (chuẩn X/P/F)
        ├── newsService.js                # Đồng bộ RSS/HTML TTN + bóc tách toàn văn, ảnh, đính kèm
        ├── ragService.js                 # TTN Smart Bot RAG + dữ liệu toàn app + thẻ Xem tin
        ├── scheduleService.js            # Xử lý TKB, phát hiện lớp Online/Meet, chỉ đường phòng
        ├── studentSyncService.js         # Hàng đợi cào TTN chống quá tải + Cache TTL 12h/24h
        └── vectorDbService.js            # Quản lý campus_knowledge & tìm kiếm cosine similarity
```
