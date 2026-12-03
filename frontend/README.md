# 📱 Smart Campus Mobile Application (Frontend)

<p align="center">
  <img src="https://img.shields.io/badge/React_Native-0.81.5-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React Native" />
  <img src="https://img.shields.io/badge/Expo-SDK_54-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Expo_Router-v6-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo Router" />
  <img src="https://img.shields.io/badge/Android_Widgets-3_Widgets-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Widgets" />
</p>

Ứng dụng di động sinh viên **Smart Campus — Trường Đại học Tây Nguyên (TNU)**, xây dựng bằng **React Native `0.81.5`**, **Expo SDK `54`**, **TypeScript `5.9`** và điều hướng **Expo Router `v6`**.

---

## ✨ 1. Tính năng nổi bật

1. **🛡️ Chính sách Không Dữ liệu Giả (Zero Mock Data)**
   - Toàn bộ Lịch học, Điểm số, Thông báo, Tin tức và Widgets sử dụng 100% dữ liệu thực; hiển thị trạng thái trống rõ ràng nếu chưa có dữ liệu.
2. **📊 Bảng điểm, Chi tiết thành phần & Mục tiêu GPA ("A full")**
   - Hiển thị GPA hệ 10, GPA hệ 4, tín chỉ tích lũy, xếp loại học lực; hỗ trợ lọc học kỳ, popup chi tiết từng môn (`CourseDetailModal`) và màn hình bảng điểm thành phần ([`grades_detail.tsx`](<app/(main)/grades/grades_detail.tsx>)).
   - **Mục tiêu GPA (`GpaGoalModal.tsx`, `gpaGoalCalculator.ts`):** Nằm ngay trong thẻ tổng kết điểm; cho phép chọn **Khá (2.5)** / **Giỏi (3.2)** / **Xuất sắc (3.6)** hoặc tự chỉnh, **nhập số trực tiếp Tổng tín chỉ**, tính ngay nếu **A full** phần còn lại có đạt mục tiêu hay không và gợi ý chọn môn `F/D/C/B` cần học cải thiện lên `A`.
3. **🤖 Trợ lý AI TTN Smart Bot**
   - Giao diện Glassmorphism Dark/Light Mode, tối ưu bàn phím Android (`Animated.Value` + `softwareKeyboardLayoutMode: "resize"`) và bóng chat nổi [`FloatingChatBot.tsx`](src/features/chat/components/FloatingChatBot.tsx).
   - Nắm dữ liệu cá nhân (`useStudentChatContext.ts`) & tính năng trong app; khi hỏi tin tức/thông báo hiển thị **1 thẻ Xem tin** ngay trong tin nhắn kèm nút **Xem tin** (mở [`home_detail.tsx`](<app/(main)/home/home_detail.tsx>)), **Mở link gốc** và danh sách **File đính kèm PDF** tải qua proxy backend.
4. **🗺️ Bản đồ Số Leaflet & Dẫn đường Dijkstra**
   - 40 địa điểm khuôn viên chuẩn hóa, 25 tuyến đường nội khu, tự xoay bản đồ theo hướng di chuyển, la bàn định hướng và **Chế độ Khách (Guest Mode)** không đòi quyền thiết bị ngoài ý muốn.
5. **📅 Thời khóa biểu Tuần động & Lớp học Online**
   - Tự tính tuần hiện tại (`dateUtils.ts`), cho phép tự thêm/sửa/xóa lịch học bù/kiểm tra (`ScheduleCustomModal.tsx`), nhận diện lớp **Online** để mở/sao chép link Google Meet (`ScheduleRoomDirectionModal.tsx`).
6. **📌 3 Android Home Screen Widgets (`src/widgets/`)**
   - **`ScheduleWidget`**: Lịch học trong ngày.
   - **`GradesWidget`**: GPA hệ 4, hệ 10, tín chỉ tích lũy và xếp loại.
   - **`SosWidget`**: Nút phát tín hiệu SOS khẩn cấp 1 chạm.
7. **🚨 SOS Realtime & Thông báo Đẩy**
   - Nhận cảnh báo SOS toàn cục qua `SosAlertModal.tsx` (lọc tự gửi theo `client_id`, tính khoảng cách GPS tới người gặp nạn), push notifications so sánh điểm mới vs cũ (`notificationService.native.ts`), hiển thị toàn màn hình Android (`sticky-immersive`).

---

## 🚀 2. Cài đặt & Khởi chạy

### Bước 1: Cài đặt dependencies
```bash
cd frontend
npm install
```

### Bước 2: Chuyển đổi chế độ Dev (Expo Go) hoặc Build APK
```bash
# Khi chạy phát triển trên Expo Go:
npm run mode:dev

# Khi chuẩn bị prebuild / EAS Build file APK độc lập:
npm run mode:apk
```
> Xem thêm hướng dẫn đóng gói APK tại [`../HUONG_DAN_UNCOMMENT_KHI_BUILD_APK.md`](../HUONG_DAN_UNCOMMENT_KHI_BUILD_APK.md).

### Bước 3: Khởi chạy & Kiểm tra TypeScript
```bash
npx expo start --go     # Quét QR bằng Expo Go, hoặc nhấn a (Android) / w (Web)
npx tsc --noEmit        # Kiểm tra lỗi TypeScript toàn frontend
npm run lint            # Kiểm tra ESLint (Expo)
```

---

## 🛠️ 3. Cấu hình Kết nối Backend API

- Tự động phát hiện địa chỉ IPv4 LAN tại [`src/services/get_IPv4.ts`](src/services/get_IPv4.ts) và [`src/services/api/client.ts`](src/services/api/client.ts):
  - **Web Browser:** gọi `http://localhost:5000/api`.
  - **Expo Go trên điện thoại thật:** tự ghép IPv4 LAN của máy đang chạy Metro (cần chung Wi-Fi và mở cổng `5000`).
  - **APK Production:** đọc `extra.apiUrl` cấu hình trong [`app.json`](app.json).

---

## 📁 4. Cấu trúc Thư mục `frontend/`

```text
frontend/
├── app/                                  # Expo Router v6 (File-based Routing)
│   ├── index.tsx                         # Màn hình Splash Deep Sapphire & kiểm tra phiên
│   ├── _layout.tsx                       # Root Layout (SafeArea, Theme, Full Screen, Push)
│   ├── (auth)/                           # _layout.tsx, index.tsx (Đăng nhập/Đăng ký/Guest), forgot-password.tsx
│   └── (main)/                           # Bottom Tabs & các màn hình chính
│       ├── _layout.tsx                   # Khai báo Tabs, FloatingChatBot & đồng bộ nền
│       ├── home/                         # index.tsx, all_articles.tsx, home_detail.tsx
│       ├── schedule/index.tsx            # Thời khóa biểu tuần/ngày & lịch tùy chỉnh
│       ├── map/index.tsx                 # Bản đồ Leaflet & dẫn đường đi bộ
│       ├── grades/                       # index.tsx (Tổng kết & Mục tiêu A full), grades_detail.tsx
│       ├── profile/                      # index.tsx, settings.tsx, change_password.tsx
│       ├── chat/index.tsx                # Trợ lý AI TTN Smart Bot
│       ├── feedback/index.tsx            # Gửi ý kiến phản ánh
│       └── sos/index.tsx                 # Cứu hộ khẩn cấp SOS & 4 hotline
├── src/
│   ├── components/                       # NavHeader, MainTabs, GlassView, LoginRequiredCard, SosAlertModal, Skeleton...
│   ├── constants/                        # appColors.ts, glassStyles.ts, globalStyles.ts
│   ├── context/                          # ThemeContext.tsx (Dark / Light mode)
│   ├── features/
│   │   ├── chat/                         # ChatMessageItem, ChatWelcomeView, FloatingChatBot, useStudentChatContext...
│   │   ├── grades/                       # components/ (CourseDetailModal, GpaGoalModal), utils/ (gpaGoalCalculator.ts)
│   │   ├── home/                         # HomeHeader, HomeGpaCard, HomeNextClassCard, HomeNewsSection, HomeNoticeModal...
│   │   ├── map/                          # leafletHtml, MapControlsOverlay, GPS/Cache hooks...
│   │   └── schedule/                     # components/ (ScheduleCard, ScheduleCustomModal, ScheduleRoomDirectionModal), utils/...
│   ├── services/                         # api/, get_IPv4.ts, notificationService.*, permissionService.ts, socketService.ts, widgetService.*
│   ├── styles/                           # common.styles.ts, screen.styles.ts, theme.ts
│   ├── utils/                            # safeArea.ts
│   └── widgets/                          # GradesWidget.tsx, ScheduleWidget.tsx, SosWidget.tsx, widgetTaskHandler.tsx
├── plugins/withHighRefreshRate.js        # Config plugin tần số quét cao Android
├── scripts/toggle_apk_mode.js            # Script chuyển đổi chế độ Dev / Build APK
├── app.json / eas.json
└── package.json
```
