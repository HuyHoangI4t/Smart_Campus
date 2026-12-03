# 🛡️ Smart Campus Admin Portal (Web Quản trị Hệ thống)

<p align="center">
  <img src="https://img.shields.io/badge/React-19.3-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8.4-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Leaflet-1.9.4-199900?style=for-the-badge&logo=leaflet&logoColor=white" alt="Leaflet" />
  <img src="https://img.shields.io/badge/Socket.io-4.8-010101?style=for-the-badge&logo=socketdotio&logoColor=white" alt="Socket.IO" />
</p>

Cổng quản trị viên (**Web Admin Portal**) của hệ sinh thái **Smart Campus — Trường Đại học Tây Nguyên (TNU)**, được xây dựng bằng **React 19 + Vite 8 + Tailwind CSS v4** (đồng bộ công nghệ với Frontend Mobile) và phục vụ qua Express Server trên cổng `5001`.

---

## 📌 1. Các phân hệ chức năng chính

1. **🔐 Đăng nhập Quản trị (`LoginView.jsx`)**
   - Xác thực JWT Admin (`/api/auth/login`), lưu phiên làm việc an toàn qua `AuthContext.jsx`.
2. **📊 Dashboard Thống kê Thời gian thực (`DashboardPage.jsx`)**
   - Theo dõi số lượng người dùng, thông báo, ý kiến phản hồi, cảnh báo SOS và biểu đồ tương tác (`Chart.js`) tự động cập nhật khi có sự kiện Socket.IO.
3. **👥 Quản lý Người dùng (`UsersPage.jsx`, `UserModal.jsx`)**
   - Tìm kiếm và lọc theo MSSV, Họ tên, Email, Lớp, Khoa, vai trò.
   - Thêm/sửa/xóa tài khoản; hỗ trợ tải ảnh đại diện từ máy (tự chuyển Base64) hoặc dán URL kèm xem trước.
4. **🗺️ Bản Đồ & Trực Ban SOS (`LocationsAndSosPage.jsx`)**
   - Thanh menu gộp gọn tab **"Bản Đồ & Trực Ban SOS"** với 2 badge đếm độc lập và **2 bản đồ Leaflet tách biệt hoàn toàn**:
     - **Bản đồ Địa Điểm Khuôn Viên (`CampusMapCard.jsx`):** Quản lý 40 địa điểm chuẩn hóa (`LocationModal.jsx`), lấy tọa độ click chuột trực tiếp, **vẽ & biên tập mạng lưới 25 tuyến đường đi bộ nội khu** (`SavePathModal.jsx`, `ManagePathsModal.jsx`) và nút khôi phục dữ liệu mặc định.
     - **Bản đồ Trực Ban Cứu Hộ SOS 24/7 (`SosMapCard.jsx`):** Theo dõi tín hiệu SOS thời gian thực qua Socket.IO (kèm âm thanh cảnh báo & badge chưa xử lý), hỗ trợ tự động chuyển sub-tab SOS và cuộn/focus tới bản đồ cứu hộ khi điều hướng từ Dashboard hoặc thanh tìm kiếm.
5. **📢 Quản lý Thông báo (`NotificationsPage.jsx`, `NotifEditModal.jsx`)**
   - Tạo, chỉnh sửa, phân loại và xóa thông báo nội bộ hiển thị trên ứng dụng sinh viên.
6. **💬 Tiếp nhận & Xử lý Phản hồi (`FeedbackPage.jsx`, `FeedbackDetailModal.jsx`)**
   - Xem chi tiết ý kiến sinh viên kèm số sao đánh giá và cập nhật trạng thái xử lý (`Chờ tiếp nhận` → `Đang xử lý` → `Đã giải quyết`).

---

## 🚀 2. Cài đặt & Khởi chạy

### Bước 1: Cài đặt dependencies
```bash
cd admin
npm install
```

### Bước 2: Cấu hình biến môi trường (`.env`)
Tham khảo [`.env.example`](.env.example):
```dotenv
# Cổng chạy Web Admin Portal
PORT=5001

# Địa chỉ API Backend (Express + MySQL)
API_URL=http://localhost:5000
```

### Bước 3: Chạy ở môi trường Dev hoặc Production
- **Phát triển (Vite HMR tại `:5001`):**
  ```bash
  npm run dev
  ```
- **Build Production ra `dist/`:**
  ```bash
  npm run build
  ```
- **Chạy Express Server phục vụ `dist/` (tự động build nếu chưa có `dist/index.html`):**
  ```bash
  npm start
  ```
  > Server phục vụ giao diện SPA tại cả `http://localhost:5001/` và `http://localhost:5001/portal`, đồng thời cấp biến runtime `window.__ENV__` qua `/env.js` và `/portal/env.js`.

### Tài khoản quản trị mặc định (Seeder Backend)
- **Tên đăng nhập:** `admin`
- **Mật khẩu:** `admin123` *(có thể thay đổi qua biến `ADMIN_DEFAULT_PASSWORD` ở `backend/.env`)*

---

## 🧪 3. Kiểm thử Admin Portal

```bash
# Chạy từ thư mục gốc LTDDDNT/
node tests/apk_fixes/test_admin_react_migration.js
node tests/apk_fixes/test_admin_map_menu_cleanup.js
```

---

## 📁 4. Cấu trúc Thư mục `admin/`

```text
admin/
├── index.html                           # HTML entry cho Vite React
├── vite.config.mjs                      # Cấu hình Vite 8 + @tailwindcss/vite
├── server.js                            # Express server phục vụ dist/, /portal & /env.js
├── .env.example                         # Biến môi trường mẫu
├── package.json
├── dist/                                # Bản build production (tạo bởi vite build)
└── src/
    ├── main.jsx                         # Mount ứng dụng React 19
    ├── App.jsx                          # Điều phối Auth, Layout & điều hướng các trang
    ├── index.css                        # Tailwind CSS v4 (@import "tailwindcss") & custom styles
    ├── constants/campusData.js          # Dữ liệu tham chiếu khuôn viên
    ├── utils/formatters.js              # Hàm định dạng ngày giờ, nhãn trạng thái
    ├── services/
    │   ├── api.js                       # Client REST API (đọc window.__ENV__.API_URL)
    │   └── socketService.js             # Kết nối Socket.IO Realtime tới Backend
    ├── context/
    │   ├── AuthContext.jsx              # Trạng thái đăng nhập Admin & Bearer token
    │   └── ToastContext.jsx             # Thông báo Toast toàn cục
    ├── components/
    │   ├── Sidebar.jsx                  # Menu điều hướng tinh gọn (1 tab Bản Đồ & SOS)
    │   ├── Topbar.jsx                   # Thanh tiêu đề & thông tin quản trị viên
    │   ├── ConfirmModal.jsx             # Modal xác nhận xóa/khôi phục
    │   └── ToastContainer.jsx           # Hiển thị toast thông báo
    └── features/
        ├── auth/LoginView.jsx           # Màn hình đăng nhập Admin
        ├── dashboard/DashboardPage.jsx  # Thống kê & biểu đồ Chart.js
        ├── users/                       # UsersPage.jsx, UserModal.jsx
        ├── locations/                   # LocationsAndSosPage.jsx, CampusMapCard.jsx, SosMapCard.jsx,
        │                                # LocationModal.jsx, SavePathModal.jsx, ManagePathsModal.jsx
        ├── notifications/               # NotificationsPage.jsx, NotifEditModal.jsx
        └── feedback/                    # FeedbackPage.jsx, FeedbackDetailModal.jsx
```
