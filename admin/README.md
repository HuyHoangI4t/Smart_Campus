# Smart Campus Admin Portal

Cổng quản trị web dành cho quản trị viên Smart Campus. Giao diện được xây dựng bằng React và Vite; backend cung cấp API dữ liệu và Socket.IO realtime.

## 1. Mục tiêu và phân hệ

### Dashboard

- Tổng hợp số tài khoản, sinh viên, địa điểm, thông báo, phản ánh và SOS.
- Biểu đồ thống kê theo tuần và dữ liệu hoạt động.
- Lối tắt đến các khu vực quản lý và hiển thị một số hoạt động gần đây.
- Cập nhật khi nhận sự kiện Socket.IO; người dùng có thể làm mới thủ công.

### Tài khoản và sinh viên

- Tìm kiếm/lọc theo dữ liệu tài khoản được backend trả về.
- Thêm, sửa và xóa tài khoản.
- Cập nhật vai trò, thông tin hồ sơ và các trường được form quản lý hỗ trợ.

### Bản đồ và trực ban SOS

- Chọn giữa quản lý địa điểm khuôn viên và bản đồ trực ban SOS.
- Chuyển giữa chế độ bản đồ và danh sách.
- Tạo/sửa/xóa địa điểm, chọn tọa độ trên bản đồ và quản lý các tuyến đường.
- Xem cảnh báo SOS, mở vị trí và cập nhật trạng thái.

### Thông báo

- Soạn, chỉnh sửa và xóa thông báo gửi tới ứng dụng.
- Xem lịch sử thông báo và trường dữ liệu theo form hiện có.

### Phản ánh

- Xem danh sách phản ánh, mở chi tiết và cập nhật trạng thái xử lý.
- Theo dõi sự kiện cập nhật khi backend phát notification realtime.

## 2. Kiến trúc giao diện

```text
src/
├── App.jsx                     # Auth, shell, tab và điều phối dữ liệu
├── components/                 # Sidebar, topbar, modal, toast
├── context/                    # AuthContext, ToastContext
├── services/
│   ├── api.js                  # REST client
│   └── socketService.js        # Socket.IO client
└── features/
    ├── auth/
    ├── dashboard/
    ├── users/
    ├── locations/
    ├── notifications/
    └── feedback/
```

`App.jsx` giữ tab hiện tại, điều phối refresh/search và truyền dữ liệu cần thiết tới các trang. Mỗi feature quản lý giao diện và trạng thái riêng. Các yêu cầu quản trị được gửi tới `/api/admin/*`.

## 3. Công nghệ

- React 19 và Vite 8.
- Tailwind CSS 4 qua plugin Vite.
- Chart.js cho biểu đồ.
- Leaflet cho bản đồ khuôn viên và SOS.
- `socket.io-client` cho cập nhật realtime.
- Express trong `server.js` để phục vụ bản build và endpoint runtime `/env.js`.

## 4. Đăng nhập và quyền truy cập

- Giao diện đăng nhập gọi API xác thực backend.
- Thông tin phiên/token được quản lý bởi `AuthContext` và service API.
- Backend áp dụng kiểm tra Bearer token và role `admin` cho router `/api/admin`.
- Khi phiên hết hạn hoặc API trả lỗi xác thực, client yêu cầu đăng nhập lại.

Không lưu token/secret vào mã nguồn hoặc README. Tài khoản khởi tạo được quản lý bởi seeder/backend; phải cấu hình và đổi thông tin khởi tạo trước khi dùng trong môi trường chia sẻ.

## 5. API và sự kiện realtime

Các nhóm API chính:

| Endpoint | Mục đích |
|---|---|
| `GET /api/admin/stats` | Số liệu Dashboard và biểu đồ. |
| `GET/POST /api/admin/users`, `PUT/DELETE /api/admin/users/:id` | Quản lý tài khoản. |
| `GET/POST /api/admin/notifications`, `PUT/DELETE /api/admin/notifications/:id` | Quản lý thông báo. |
| `GET /api/admin/feedback`, `PUT /api/admin/feedback/:id/status`, `DELETE /api/admin/feedback/:id` | Theo dõi phản ánh. |
| `GET /api/admin/sos`, `PUT /api/admin/sos/:id/status`, `DELETE /api/admin/sos/:id` | Theo dõi cảnh báo SOS. |
| `/api/admin/locations` và `/api/admin/locations/:id` | CRUD địa điểm; `/reset` khôi phục dữ liệu mặc định. |
| `/api/admin/paths` và `/api/admin/paths/:id` | CRUD tuyến đường; `/reset` khôi phục dữ liệu mặc định. |

Các sự kiện Socket.IO được sử dụng gồm `stats_update`, `activity_update`, `new_sos`, `sos_status_changed`, `new_feedback` và nhóm `notifications_changed`/các sự kiện thông báo.

Chi tiết request/response xem trong Swagger tại `http://localhost:5000/api-docs`.

## 6. Cài đặt và chạy

### Development

```powershell
cd admin
npm install
npm run dev
```

Vite mặc định chạy tại `http://localhost:5001`.

### Production

Tạo `admin/.env` từ `.env.example`, cấu hình API URL, sau đó:

```powershell
npm run build
npm start
```

`server.js` phục vụ `dist/` tại `/` và `/portal`, đồng thời cấp `window.__ENV__` qua `/env.js`. Vite cũng nạp `API_URL` từ môi trường để cấp cấu hình cho client; có thể dùng `VITE_API_URL` làm biến thay thế ở phía client. Mặc định phát triển trỏ tới backend `http://localhost:5000`.

### Cấu hình

`admin/.env.example`:

```dotenv
PORT=5001
API_URL=http://localhost:5000
```

Đây là giá trị phát triển. Hãy dùng URL backend phù hợp với môi trường triển khai và không commit thông tin nhạy cảm.

## 7. Kiểm thử

Các kiểm tra admin hiện nằm trong nhóm test ở repository root:

```powershell
cd ..
node tests/apk_fixes/test_admin_react_migration.js
node tests/apk_fixes/test_admin_map_menu_cleanup.js
```

Build kiểm tra cú pháp/bundle:

```powershell
cd admin
npm run build
```

Repository chưa có test runner giao diện riêng như Playwright/RTL hoặc báo cáo coverage cho Admin Portal.

## 8. Cấu trúc chi tiết

```text
admin/
├── server.js
├── index.html
├── vite.config.mjs
├── .env.example
├── package.json
└── src/
    ├── App.jsx
    ├── index.css
    ├── components/
    ├── context/
    ├── services/
    ├── utils/
    └── features/
        ├── auth/
        ├── dashboard/
        ├── users/
        ├── locations/
        ├── notifications/
        └── feedback/
```

## 9. Lưu ý vận hành

- Backend phải chạy và truy cập được; kiểm tra `/api/health` trước khi đánh giá dữ liệu dashboard.
- Socket.IO phụ thuộc vào kết nối liên tục; khi mất kết nối cần dùng thao tác làm mới hoặc kết nối lại.
- Dữ liệu bản đồ/tuyến đường được lưu trong MySQL; thao tác reset có thể ghi đè dữ liệu tùy chỉnh nên cần xác nhận trước khi sử dụng.
- Build có thể hiển thị cảnh báo chunk lớn hoặc `/env.js` tùy cách build/serve; cần phân biệt cảnh báo đóng gói với lỗi runtime API.

Đọc thêm [README tổng thể](../README.md) và [README backend](../backend/README.md).
