# Smart Campus Mobile

Ứng dụng dành cho sinh viên và khách sử dụng Smart Campus. Phân hệ được xây dựng bằng React Native, Expo SDK, TypeScript và Expo Router; các màn hình Android Widgets được đăng ký qua `react-native-android-widget`.

## 1. Chức năng

### Tài khoản và hồ sơ

- Đăng nhập, đăng ký/xác minh OTP, khôi phục mật khẩu và đổi mật khẩu.
- Xem và cập nhật hồ sơ theo các API được backend cung cấp.
- Một số màn hình công khai có thể dùng ở chế độ khách; chức năng gắn với dữ liệu cá nhân yêu cầu đăng nhập.

### Trang chủ

- Tổng hợp lịch học sắp tới, GPA, tin tức và thông báo.
- Mở danh sách/bài viết chi tiết và các hành động nhanh.
- Thẻ “lớp tiếp theo” có các trạng thái đang học, sắp tới và không có lịch. Logic hiện bỏ Thứ Bảy/Chủ Nhật và tìm lớp tiếp theo trong những tuần sau nếu không còn lớp phù hợp trong ngày hiện tại.

### Thời khóa biểu

- Xem lịch theo tuần và ngày, chuyển tuần và xem thông tin học phần.
- Thêm, chỉnh sửa hoặc xóa lịch cá nhân theo luồng UI được cung cấp.
- Mở hướng dẫn đường tới phòng học khi ánh xạ được phòng tới địa điểm.
- Nhận diện một số thông tin lớp học trực tuyến và cung cấp hành động mở link khi dữ liệu có sẵn.

### Kết quả học tập

- Xem điểm học phần, chi tiết điểm và GPA theo dữ liệu backend.
- Xem tín chỉ và xếp loại được tính từ dữ liệu điểm.
- Mô phỏng mục tiêu GPA dựa trên thông tin tín chỉ/điểm còn lại.

### Bản đồ khuôn viên

- Hiển thị bản đồ Leaflet trong WebView, các điểm và tuyến đường khuôn viên.
- Tìm kiếm địa điểm, định vị và dẫn đường khi quyền/dữ liệu vị trí phù hợp.
- Tài nguyên Leaflet được nạp bất đồng bộ và giữ Promise/cache trong module để tránh khởi tạo lại liên tục.

### Tin tức, chatbot, phản ánh và SOS

- Đọc tin/thông báo được backend tổng hợp, xem nội dung và tệp đính kèm nếu có.
- Hỏi TTN Smart Bot và mở hành động gợi ý.
- Gửi phản ánh và xem trạng thái.
- Gửi tín hiệu SOS, dùng GPS khi người dùng cấp quyền và nhận cập nhật realtime khi kết nối.

### Android Widgets

| Widget | Dữ liệu hiển thị |
|---|---|
| `ScheduleWidget` | Lịch học hôm nay và lớp kế tiếp. |
| `GradesWidget` | GPA, điểm và thông tin tín chỉ. |
| `SosWidget` | Lối tắt thao tác SOS. |

Đăng ký widget và kích thước ban đầu được khai báo trong `app.json`; xử lý tác vụ nằm trong `src/widgets/widgetTaskHandler.tsx`.

## 2. Route và cấu trúc giao diện

Expo Router ánh xạ các tệp trong `app/` thành màn hình:

| Route | Mục đích |
|---|---|
| `(auth)/index` | Đăng nhập, đăng ký và chế độ khách. |
| `(auth)/forgot-password` | Quy trình khôi phục mật khẩu. |
| `(main)/home/index` | Trang chủ. |
| `(main)/schedule/index` | Thời khóa biểu. |
| `(main)/map/index` | Bản đồ và chỉ đường. |
| `(main)/grades/index` | Tổng quan điểm/GPA. |
| `(main)/grades/grades_detail` | Chi tiết điểm. |
| `(main)/profile/index` | Hồ sơ và cài đặt liên quan. |
| `(main)/profile/settings` | Cài đặt ứng dụng. |
| `(main)/profile/change_password` | Đổi mật khẩu. |
| `(main)/feedback/index` | Gửi/xem phản ánh. |
| `(main)/sos/index` | SOS và liên hệ hỗ trợ. |
| `(main)/chat/index` | TTN Smart Bot. |
| `(main)/home/home_detail`, `(main)/home/all_articles` | Chi tiết và danh sách bài viết. |

`app/(main)/_layout.tsx` cấu hình tab chính, floating chatbot, Socket.IO và một lần nạp dữ liệu nền sau khi giao diện đã mount.

## 3. Kiến trúc phía client

```text
app/                  Expo Router và bố cục màn hình
src/features/         UI/logic theo tính năng
src/services/api/     REST, timeout, headers, cache và dedup request
src/services/         Socket.IO, thông báo, quyền thiết bị, widget
src/context/          Theme và trạng thái chia sẻ
src/widgets/          Android widgets và task handler
```

API client:

- Lấy token và mã sinh viên từ AsyncStorage để tạo request headers.
- Có timeout request, cache trong bộ nhớ/AsyncStorage và helper chống gửi trùng request đang chạy.
- Base URL được chọn tại `src/services/get_IPv4.ts`: web dev dùng `localhost:5000`; Expo Go trên thiết bị thử lấy host Metro; production dùng URL khai báo trong module này.
- Khi kiểm thử thiết bị thật, điện thoại phải truy cập được máy chạy backend qua mạng và firewall.

## 4. Công nghệ và yêu cầu nền tảng

- React Native 0.81, React 19, Expo SDK 54, TypeScript.
- Expo Router 6, React Navigation, Reanimated, Safe Area Context.
- AsyncStorage, WebView, Expo Location, Notifications và Image Picker.
- `react-native-android-widget` cho các widget trên Android.

Quyền vị trí, camera, thư viện ảnh và thông báo được khai báo qua `app.json`/config plugin. Một số khả năng native cần được xác minh bằng development build hoặc APK; Expo Go không đại diện cho tất cả hành vi native.

## 5. Cài đặt và chạy

```powershell
cd frontend
npm install
npm run mode:dev
npx expo start --go
```

Các lệnh dự án:

```powershell
npm run web
npm run android
npm run lint
npm run mode:apk
npx tsc --noEmit
```

`mode:dev` và `mode:apk` là script kiểm tra/chuẩn bị cấu hình entry cho Expo Go hoặc build native; chúng không tự thay thế toàn bộ quy trình build/release của Android.

## 6. Kiểm thử

Các bài test dùng chung nằm ở thư mục gốc:

```powershell
cd ..
node tests/home/test_home_next_class.js
node tests/schedule/run_all_tests.js
node tests/map/test_lazy_map_startup.js
node tests/widgets/test_widget_data.js
node tests/run_all.js
```

Kiểm tra type và lint:

```powershell
cd frontend
npx tsc --noEmit
npm run lint
```

Repository hiện dùng script Node.js và kiểm tra TypeScript/lint; chưa cấu hình Jest/Vitest/Detox hay báo cáo coverage thống nhất.

## 7. Lưu ý cấu hình và triển khai

- Cập nhật URL API trong `src/services/get_IPv4.ts` khi đổi backend hoặc môi trường.
- Không commit token, thông tin sinh viên hoặc khóa dịch vụ.
- Kiểm tra quyền GPS, thông báo và camera trên thiết bị mục tiêu.
- Kiểm tra widgets trên Android build native; cấu hình widget nằm trong `app.json`.
- Bản đồ phụ thuộc dữ liệu địa điểm/tuyến đường và quyền vị trí; nếu không có GPS, trải nghiệm sẽ dùng các lựa chọn/điểm tham chiếu thay thế được cung cấp trong UI.

## 8. Cấu trúc thư mục chính

```text
frontend/
├── app/
│   ├── (auth)/
│   └── (main)/
├── src/
│   ├── components/
│   ├── constants/
│   ├── context/
│   ├── features/
│   ├── services/
│   ├── styles/
│   ├── utils/
│   └── widgets/
├── plugins/
├── scripts/
├── app.json
├── eas.json
└── package.json
```

Đọc thêm [tài liệu tổng quan dự án](../README.md) và [mô tả chức năng toàn ứng dụng](../MO_TA_CHUC_NANG_TOAN_UNG_DUNG.md).
