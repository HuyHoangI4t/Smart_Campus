# 🎓 SMART CAMPUS - HỆ SINH THÁI SỔ TAY & TIỆN ÍCH SINH VIÊN (TNU)

<p align="center">
  <img src="https://img.shields.io/badge/React_Native-0.81.5-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React Native" />
  <img src="https://img.shields.io/badge/Expo-SDK_54-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo" />
  <img src="https://img.shields.io/badge/Admin_Portal-React_19_+_Vite_8-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite React" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express.js-4.21-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/MySQL-8.0-4479A1?style=for-the-badge&logo=mysql&logoColor=white" alt="MySQL" />
  <img src="https://img.shields.io/badge/Socket.io-4.8-010101?style=for-the-badge&logo=socketdotio&logoColor=white" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge" alt="MIT License" />
</p>

> **Smart Campus** là hệ sinh thái ứng dụng số đa nền tảng dành cho sinh viên và ban quản trị **Trường Đại học Tây Nguyên (TNU)**:
> - 📱 **Mobile App (`frontend/`):** React Native + Expo SDK 54 (TypeScript), tích hợp Thời khóa biểu động & Online Meet, Bảng điểm & **Mục tiêu GPA / Giả lập "A full"**, Bản đồ số 40 địa điểm & Dẫn đường Dijkstra, Trợ lý AI **TTN Smart Bot** (nắm dữ liệu trong app & kèm thẻ **Xem tin / Link / File đính kèm**), SOS Realtime bán kính 50m và 3 Android Widgets.
> - 💻 **Web Admin Portal (`admin/`):** React 19 + Vite 8 + Tailwind CSS v4, quản trị Dashboard realtime, Người dùng (Avatar Base64/URL), **Bản Đồ & Trực Ban SOS** tách biệt 2 bản đồ Leaflet, biên tập tuyến đường nội khu, Thông báo và Phản hồi qua Socket.IO.
> - ⚙️ **Backend API (`backend/`):** Node.js + Express + MySQL 8.0 + Socket.IO + Gemini Vector RAG (`gemini-2.5-flash` / `gemini-embedding-001`), có Cache TTL, Rate Limiter Queue và Cron Sync bảo vệ cổng đào tạo.

---

## ✨ 1. Tính năng nổi bật của Hệ thống

### 📱 1. Ứng dụng Di động (`frontend/` - Expo / React Native)
- **🛡️ Chính sách Không Dữ liệu Giả (Zero Mock Data):** Toàn bộ lịch học, điểm số, thông báo, tin tức và widgets dùng 100% dữ liệu thực; hiển thị trạng thái trống rõ ràng khi chưa có dữ liệu.
- **📊 Bảng điểm, Thành phần & Mục tiêu GPA ("A full"):**
  - Tổng hợp GPA hệ 4, GPA hệ 10, tín chỉ tích lũy, xếp loại học lực; bấm từng học phần xem điểm thành phần (`ĐBP`, `Thi 1`, `Thi 2`, `Điểm HP`).
  - **Mô phỏng Mục tiêu GPA (`GpaGoalModal`):** Chọn mốc **Khá (2.5)** / **Giỏi (3.2)** / **Xuất sắc (3.6)** hoặc tự chỉnh; nhập số **Tổng tín chỉ** khóa học để biết nếu **A full** phần còn lại có đạt mục tiêu hay không, và gợi ý chọn môn `F/D/C/B` cần học cải thiện lên `A`.
- **🤖 Trợ lý AI TTN Smart Bot (Full App Context + Xem tin):**
  - Hiểu dữ liệu cá nhân và chức năng bên trong app: **Hồ sơ** (MSSV, lớp, khoa, email, SĐT), **TKB** (hôm nay, ngày mai, từng thứ, tìm theo môn, lịch thi/học bù, Online Meet, khung giờ 12 tiết ĐH Tây Nguyên), **Điểm từng môn**, **Học phí**, **Mục tiêu A full**, **40 địa điểm bản đồ & giải mã phòng `X.Y.Z`**, **trạng thái Phản ánh**, **lịch sử SOS** và **Thông báo nội bộ**.
  - Khi hỏi **Tin tức / Thông báo mới nhất** (`tin tức mới nhất`, `thông báo thi KTHP`...), Bot trả lời kèm **1 thẻ Xem tin** đọc toàn văn trong app, nút **Mở link gốc** và nút tải trực tiếp **File đính kèm (PDF/DOCX)**.
- **🗺️ Bản đồ Số & Dẫn đường Nội bộ (Leaflet + Dijkstra):**
  - **40 địa điểm thực tế** (Nhà học 1–12, Nhà 7, Nhà 9 Khoa KHTN&CN/CNTT, Tòa nhà Điều hành, Thư viện Trung tâm, Bệnh viện trường, KTX 1–4, Căn tin...) cùng **25 tuyến đường đi bộ nội khu**.
  - Xoay bản đồ theo hướng di chuyển, la bàn lọc nhiễu cảm biến, chọn cổng xuất phát và hỗ trợ Chế độ Khách (Guest Mode).
- **📅 Thời khóa biểu & Phòng học Online:** Xác định tuần học động theo ngày thực, tự thêm/sửa/xóa lịch học bù/thi/cá nhân, nhận diện lớp học **Online** (hiển thị mã & nút mở Google Meet thay vì chỉ đường tòa nhà).
- **📌 3 Android Home Screen Widgets:** `GradesWidget`, `ScheduleWidget` và `SosWidget` cập nhật trực tiếp ra màn hình chính Android; giao diện hỗ trợ **Full Screen** (`sticky-immersive`) & Dark/Light Mode.
- **🚨 Cứu hộ SOS & Thông báo Đẩy:** Báo động SOS Realtime qua Socket.IO (lọc `client_id` tự gửi, tính khoảng cách GPS thực tế và hiển thị `SosAlertModal`), so sánh điểm mới vs cũ để báo điểm qua `expo-notifications`.

### 💻 2. Cổng Quản trị Web (`admin/` - Port `5001`)
- Kiến trúc **React 19 + Vite 8 + Tailwind CSS v4** đồng bộ với Frontend, phục vụ qua Express `server.js` (cả `/` và `/portal`).
- **📊 Dashboard Realtime:** Biểu đồ Chart.js & thống kê trực tiếp người dùng, phản hồi, SOS.
- **👥 Quản lý Người dùng:** Tìm kiếm/lọc theo MSSV, lớp, khoa; thêm/sửa tài khoản hỗ trợ upload ảnh chuyển Base64 hoặc URL.
- **🗺️ Bản Đồ & Trực Ban SOS (2 Bản đồ Tách biệt):**
  - `CampusMapCard`: Quản lý 40 địa điểm, lấy tọa độ click bản đồ và **vẽ / chỉnh sửa mạng lưới đường đi bộ** Leaflet.
  - `SosMapCard`: Theo dõi & tiếp nhận tín hiệu SOS khẩn cấp 24/7 theo thời gian thực qua Socket.IO.
- **📢 Thông báo & 💬 Phản hồi:** Phát thông báo toàn trường và duyệt/chuyển trạng thái phản hồi sinh viên.

---

## 🚀 2. Kiến trúc Đồng bộ & Tối ưu Quy mô (`backend/`)

```text
Yêu cầu Điểm / Lịch học / Tin tức từ App
               │
               ▼
   ┌───────────────────────────────┐
   │ Cache MySQL & RAM             │
   │ Điểm: 12h | TKB: 24h | News   │
   └──────────────┬────────────────┘
                  │
        Còn hạn?  ├── Có ──► Trả từ MySQL (~1-2ms, 0 req ra ngoài)
                  │
                  └── Hết hạn / Force Refresh
                             │
                             ▼
            Queue FIFO (max 3 concurrent, gap 200ms)
            + In-Flight Deduplication (1 Promise chung)
                             │
                             ▼
            Cào cổng www.ttn.edu.vn
            (TKB/Điểm PHP & Dual RSS → HTML danh mục cho Tin tức)
                             │
                             ▼
            Lưu MySQL (`smartcampus`) ──► Phản hồi Client
```

- **Cron Job (`node-cron`):** Tự động đồng bộ **3 lần/ngày lúc `06:00, 12:00, 18:00` (Asia/Ho_Chi_Minh)** + khởi tạo cache khi start server (`INITIAL_STARTUP_CACHE`).
- **News & Announcements Fail-safe (`newsService.js`):** Thử RSS không gây lỗi `404` và tự động fallback cào trực tiếp trang danh mục HTML (`svthongbao?limit=20`, `mthongbao/thongbaosv?limit=20`, `mthongbao/tintuc?limit=20`) kèm bóc tách ngày tiếng Việt/slug, ảnh gốc và file đính kèm PDF/DOCX.
- **Data Pruning:** Tự động dọn lịch chính khóa cũ hơn **45 ngày**, giữ nguyên 100% lịch tùy chỉnh của sinh viên.

---

## 🛠️ 3. Công nghệ Sử dụng (Tech Stack)

| Phân hệ | Công nghệ & Thư viện chủ đạo |
|:---|:---|
| **Mobile App (`frontend/`)** | React Native `0.81.5`, React `19.1`, Expo SDK `~54.0.36`, TypeScript `~5.9.2`, Expo Router `~6.0.24`, Reanimated `~4.1`, WebView `13.15` + Leaflet `1.9`, `react-native-android-widget`, `expo-notifications`, `socket.io-client` |
| **Web Admin (`admin/`)** | React `19.3.1`, Vite `8.4.1`, Tailwind CSS `4.3.5` (`@tailwindcss/vite`), Lucide React `1.86`, Chart.js `4.6`, Leaflet `1.9.4`, Socket.IO Client `4.8.4`, Express `4.21` |
| **Backend API (`backend/`)** | Node.js `>= 18`, Express `4.21.2`, MySQL2 `3.12.0`, Socket.IO `4.8.4`, Axios `1.7`, Cheerio `1.0`, `node-cron`, `nodemailer`, `bcryptjs`, Gemini REST API (`gemini-2.5-flash` / `gemini-3.5-flash-lite` / `gemini-embedding-001`), Swagger UI (`swagger-ui-express`) |
| **Database** | MySQL 8.0 InnoDB (**13 bảng**: 12 bảng lõi trong `tables.js` + `campus_knowledge` cho Vector Embeddings) |
| **Kiểm thử (`tests/`)** | Node.js Test Runner (`tests/run_all.js`), `tests/schedule/` (4 suites) & `tests/apk_fixes/` (15 suites) |

---

## 🧪 4. Hệ thống Kiểm thử Tự động

```bash
# Chạy toàn bộ bộ kiểm thử từ thư mục gốc:
node tests/run_all.js

# Hoặc chạy từng nhóm riêng:
node tests/schedule/run_all_tests.js
node tests/apk_fixes/run_apk_tests.js

# Kiểm tra TypeScript Mobile App & build production Web Admin:
cd frontend && npx tsc --noEmit
cd admin && npm run build
```

- **`tests/schedule/` (4 bài test):** `test_week_calculation.js`, `test_process_schedule.js`, `test_custom_schedule.js`, `test_fallback_dynamic_weeks.js`.
- **`tests/apk_fixes/` (15 bài test):** Kiểm tra Zero Mock Data, Chatbot tin tức/dữ liệu app (`test_chatbot_smart_news.js`), Mục tiêu GPA A-full (`test_gpa_goal_simulator.js`), Đồng bộ điểm (`test_grade_sync_consistency.js` — kiểm tra đối chiếu dữ liệu MSSV thực trong DB), So sánh điểm mới/cũ, tính bán kính SOS 50m & SOS Realtime, Online Schedule/Meet, Clean Profile, Chat keyboard layout, Floating ChatBot, Modal thông báo, Redirect `/api-docs`, và kiểm tra React Admin (`test_admin_react_migration.js`, `test_admin_map_menu_cleanup.js`).

---

## 🚀 5. Cài đặt & Khởi chạy nhanh

### Yêu cầu
- **Node.js** `>= 18.x`
- **MySQL Server 8.0** hoặc **XAMPP** chạy cổng `3306`
- **Expo Go** trên điện thoại (hoặc Android Studio / Trình duyệt Web)

### Cách 1: Khởi chạy 1 chạm trên Windows
Nhấp đúp **`start_all.bat`** (hoặc **`run.bat`**) để mở 3 tab Windows Terminal song song:
1. **BACKEND (`:5000`)** — `npm run dev`
2. **ADMIN (`:5001`)** — `npm start`
3. **FRONTEND EXPO** — `npx expo start --go`

### Cách 2: Khởi chạy thủ công từng phân hệ

1. **Khởi tạo Backend (`:5000`):**
   ```bash
   cd backend
   npm install
   # Tạo file .env từ .env.example (cấu hình DB_*, JWT_SECRET, GEMINI_API_KEY, SMTP_*)
   npm run dev
   ```
   > Backend tự động tạo database `smartcampus` (nếu có quyền), khởi tạo bảng, nạp tài khoản Admin mặc định (`admin` / `admin123`), 40 địa điểm và 25 tuyến đường nội bộ.
   > - Swagger UI: `http://localhost:5000/api-docs`
   > - Health Check: `http://localhost:5000/api/health`

2. **Khởi tạo Web Admin (`:5001`):**
   ```bash
   cd admin
   npm install
   npm run build   # Build bản React Vite ra dist/ (hoặc npm run dev để hot-reload)
   npm start       # Phục vụ tại http://localhost:5001
   ```

3. **Khởi chạy Mobile App (`frontend/`):**
   ```bash
   cd frontend
   npm install
   npm run mode:dev   # Khi chạy Expo Go
   # npm run mode:apk # Khi chuẩn bị build APK / EAS Build
   npx expo start --go
   ```
   > Chi tiết chuyển đổi và build APK xem thêm tại [`HUONG_DAN_UNCOMMENT_KHI_BUILD_APK.md`](HUONG_DAN_UNCOMMENT_KHI_BUILD_APK.md).

---

## 📁 6. Cấu trúc Thư mục Dự án

```text
LTDDDNT/
├── start_all.bat                         # Khởi động đồng thời Backend, Admin, Frontend
├── run.bat                               # Gọi start_all.bat
├── README.md                             # Tài liệu tổng quan hệ thống
├── HUONG_DAN_UNCOMMENT_KHI_BUILD_APK.md  # Hướng dẫn bật module native khi build APK
├── TAI_LIEU_KIEN_TRUC_HE_THONG.md        # Đặc tả kiến trúc hệ thống
│
├── admin/                                # Web Admin Portal (React 19 + Vite 8 + Tailwind v4, Port 5001)
│   ├── src/                              # Mã nguồn React (components, context, features, services, utils)
│   ├── dist/                             # Bundle production được Vite build
│   ├── index.html                        # Entry HTML cho Vite
│   ├── vite.config.mjs                   # Cấu hình Vite & Tailwind CSS v4
│   ├── server.js                         # Express server phục vụ dist/, /portal và /env.js
│   ├── .env.example
│   ├── package.json
│   └── README.md
│
├── backend/                              # Backend API & Realtime Server (Node.js + Express, Port 5000)
│   ├── src/
│   │   ├── config/                       # db.js, initDb.js, swagger.js
│   │   ├── controllers/                  # auth, student, campus, general, news, admin Controllers
│   │   ├── database/                     # tables.js (12 bảng), seedData.js (40 điểm, 25 đường), seeders.js
│   │   ├── middlewares/                  # authMiddleware.js (JWT & phân quyền Admin)
│   │   ├── models/                       # userModel.js
│   │   ├── routes/                       # auth, student, campus, general, news, chat, admin Routes
│   │   ├── services/                     # grade, schedule, news, rag, vectorDb, cron, studentSync Services
│   │   └── server.js                     # Entry point HTTP + Socket.IO + Cron
│   ├── .env.example
│   ├── package.json
│   └── README.md
│
├── frontend/                             # Mobile App (Expo SDK 54 + React Native 0.81 + TypeScript)
│   ├── app/                              # Expo Router (index, _layout, (auth), (main) tabs & sub-screens)
│   ├── src/                              # components, constants, context, features, services, styles, widgets
│   ├── scripts/                          # toggle_apk_mode.js (dev / build)
│   ├── plugins/                          # Native config plugins (withHighRefreshRate)
│   ├── app.json / eas.json
│   ├── package.json
│   └── README.md
│
└── tests/                                # Bộ kiểm thử tự động
    ├── schedule/                         # 4 test kiểm tra lịch học & tuần động
    ├── apk_fixes/                        # 15 test kiểm tra nghiệp vụ, RAG, GPA, SOS, Admin
    └── run_all.js                        # Trình chạy toàn bộ test suites
```

---

## 🔌 7. Các Nhóm API Chính (`/api/*`)

| Nhóm Route | Endpoint tiêu biểu | Chức năng |
|:---|:---|:---|
| **System** | `GET /api/health`, `GET /api-docs`, `GET /api/cron/status`, `POST /api/cron/sync` | Kiểm tra hệ thống, Swagger UI & điều khiển Cron |
| **Auth** | `POST /api/auth/login`, `/register`, `/register-verify`, `/forgot-password`, `/verify-otp`, `/reset-password`, `GET /api/auth/me`, `PUT /api/auth/change-password` | Đăng nhập, đăng ký/quên mật khẩu OTP, đổi mật khẩu |
| **Student** | `GET/POST /api/student/grades`, `/schedule`, `POST/PUT/DELETE /api/student/schedule/custom`, `GET/PUT /api/student/profile` | Điểm số, TKB (Cache 12h/24h), lịch tự tạo, hồ sơ |
| **Campus & General** | `GET /api/campus/map`, `/paths`, `/dashboard`, `POST /api/campus/feedback`, `/sos`, `GET/POST/DELETE /api/general/notifications` | Bản đồ 40 địa điểm, 25 tuyến đường, Feedback, SOS Realtime, Thông báo |
| **News** | `GET /api/news`, `/announcements`, `/tintuc`, `/article-detail`, `/image-proxy`, `/download-attachment` | Tin tức/Thông báo TTN (RSS + HTML fallback), proxy ảnh & tải PDF |
| **Chatbot** | `POST /api/chat/ask`, `GET /api/chat/suggestions` | TTN Smart Bot RAG + dữ liệu SV + tin tức + địa điểm |
| **Admin** *(JWT Admin)* | `/api/admin/stats`, `/users`, `/notifications`, `/feedback`, `/sos`, `/locations`, `/paths` | Toàn bộ API quản trị & reset seeders |

---

## 👥 8. Tác giả & Thành viên Thực hiện

Dự án học phần **Lập trình ứng dụng đa nền tảng (LTUDDNT)** — Khoa Khoa học Tự nhiên và Công nghệ, Trường **Đại học Tây Nguyên**:

| STT | Họ và tên | Mã sinh viên | Vai trò | Email liên hệ |
|:---:|:---|:---:|:---|:---|
| 1 | **Nguyễn Huy Hoàng** | **23103023** | **Trưởng nhóm (Team Leader)** | [huyhoangpro187@gmail.com](mailto:huyhoangpro187@gmail.com) |
| 2 | **Lê Xuân Hoàng** | **23103022** | Thành viên | |
| 3 | **Nguyễn Thị Mỹ Duyên** | **23103095** | Thành viên | |
| 4 | **Mai Đàm Thế Kiên** | **23103035** | Thành viên | |

---

## 📄 9. Giấy phép

Phân phối theo giấy phép **MIT License**.
