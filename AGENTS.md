# AGENTS.md — Smart Campus (LTDDDNT) Source Code Map & Agent Guide

> Đọc file này trước khi tìm kiếm hoặc mở nhiều file trong dự án. Đây là bản đồ mã nguồn chính xác của hệ sinh thái **Smart Campus — Trường Đại học Tây Nguyên (TNU)** giúp agent nhảy thẳng tới đúng file cần sửa.

---

## 1. Tổng quan & Lệnh chạy nhanh

| Phân hệ | Đường dẫn | Cổng mặc định | Stack chính | Lệnh dev / build |
| :--- | :--- | :---: | :--- | :--- |
| **Backend API** | `backend/` | `:5000` | Node.js ≥18, Express 4.21, MySQL2, Socket.IO 4.8, Cheerio, `node-cron`, Gemini REST API | `cd backend && npm run dev` (hoặc `npm start`) |
| **Admin Portal** | `admin/` | `:5001` | React 19, Vite 8, Tailwind CSS v4, Leaflet, Chart.js, Socket.IO Client, Express host | `cd admin && npm run dev` / `npm run build && npm start` |
| **Mobile & Web App** | `frontend/` | `:8081` | Expo SDK 54, React Native 0.81.5, TypeScript 5.9, Expo Router v6, Android Widgets | `cd frontend && npx expo start --go` (nhấn `w` hoặc `npm run web` cho Chrome) |

- **Khởi động đồng thời 3 phân hệ (Windows):** `run.bat` / `start_all.bat`
- **Database:** MySQL 8.0 (`smartcampus`), tự khởi tạo bảng + seeders khi Backend khởi động (`backend/src/database/index.js`).
- **Tài khoản Admin mặc định (Seeder):** `admin` / `admin123` (cấu hình qua `ADMIN_DEFAULT_PASSWORD` ở `backend/.env`).
- **API Docs:** `http://localhost:5000/api-docs` (`GET /` tự redirect 302 sang `/api-docs`).
- **Dev Web API URL:** `frontend/src/services/get_IPv4.ts` tự trỏ `http://localhost:5000/api` khi `Platform.OS === 'web' && __DEV__`, IPv4 LAN khi Expo Go, và Render URL khi `!__DEV__`.

---

## 2. Quy tắc bắt buộc & Ràng buộc kiểm thử (KHÔNG ĐƯỢC PHÁ)

1. **Zero Mock Data:**
   - `FALLBACK_SCHEDULE = []` (`frontend/src/features/schedule/constants.ts`), `FALLBACK_ANNOUNCEMENTS = []`, `FALLBACK_NEWS = []` (`backend/src/services/newsService.js`). Tuyệt đối không chèn dữ liệu mẫu cho lịch học, điểm số, tin tức hay widgets.
2. **Bảo toàn dữ liệu lịch tự tạo của sinh viên:**
   - Khi đồng bộ hoặc dọn lịch cũ (`pruneStaleSchedules`, > 45 ngày), luôn giữ nguyên 100% dòng có `is_custom = 1`.
3. **Database luôn đúng 13 bảng (`backend/src/database/schema/index.js`):**
   - `schema/index.js` kiểm tra chặt `Object.keys(tableDefinitions).length === 13`. Nếu thêm/bớt bảng phải cập nhật đồng bộ cả `schema/` lẫn `tests/database/test_schema_helpers.js`.
4. **Ràng buộc các bài test hiện có (`tests/apk_fixes/`):**
   - `frontend/app/index.tsx`: phải chứa `LinearGradient`, `SMART CAMPUS`, `ĐẠI HỌC TÂY NGUYÊN`, `Animated.loop`, `ActivityIndicator`.
   - `frontend/src/features/chat/components/FloatingChatBot.tsx`: phải giữ `onStartShouldSetPanResponder: () => true`, `pan.getLayout()`, logic `snapX`, `if (isHiddenRoute) return null`, `favicon.png`, `dockedLogo`, `freeLogo`.
   - `frontend/src/features/schedule/components/ScheduleRoomDirectionModal.tsx`: giữ `expo-clipboard`, `Clipboard.setStringAsync`, chuỗi `Mã tham gia phòng học`, `Sao chép mã phòng`, `Tham gia Google Meet ngay`.
   - `frontend/src/features/home/components/HomeNextClassCard.tsx`: giữ `isOnline ? "Mở link" : "Chỉ đường"`, `Linking.openURL`, `handleActionPress`.
   - `admin/src/components/Sidebar.jsx`: **không** tạo `id="navbtn-sos"` riêng; giữ tab gộp `id="navbtn-locations"` (`Bản Đồ &amp; Trực Ban SOS`), `id="totalLocationsCount"`, `id="navBadgeSos"`, và ánh xạ `const activeNavKey = currentTab === 'sos' ? 'locations' : currentTab;`.
   - `admin/src/features/locations/CampusMapCard.jsx`: **không** thêm `id="btnToggleSosLayer"`, giữ comment vô hiệu hóa vẽ marker SOS; `SosMapCard.jsx` giữ `id="sosCampusMapCard"`.
5. **An toàn đa nền tảng (Expo Web + Native):**
   - Hủy watcher `expo-location` luôn dùng `safeRemoveLocationSubscription` (`frontend/src/utils/safeLocation.ts`) để tránh crash `LocationEventEmitter.removeSubscription is not a function` trên Web.
   - Bản đồ `frontend/app/(main)/map/index.tsx`: dùng `<iframe srcDoc>` + `window.postMessage` khi `Platform.OS === 'web'`, giữ `<WebView>` trên Android/iOS; mọi thông điệp từ `leafletHtml.ts` đi qua `postBridgeMessage()`.
   - Không lồng `<Pressable>`/`<TouchableOpacity>` có `accessibilityRole="button"` bên trong nút khác (tránh lỗi `<button> cannot contain a nested <button>` trên Web).
   - Giữ `backBehavior="history"` và `screenListeners` (`blurActiveElementOnWeb`) trong `frontend/app/(main)/_layout.tsx`.
   - Sau khi sửa `admin/src/**`, **luôn chạy `cd admin && npm run build`** để cập nhật `admin/dist/` mà `admin/server.js` phục vụ.

---

## 3. Bản đồ Backend (`backend/src/`)

### Core & Middleware
- `backend/src/server.js`: Express + HTTP + Socket.IO + Activity Micro-Batch Queue + Keep-Alive 10 phút + Cron boot; mount 7 nhóm route `/api/{auth,student,campus,general,admin,news,chat}`.
- `backend/src/config/db.js`, `initDb.js`, `swagger.js`: MySQL2 pool, gọi khởi tạo DB, cấu hình Swagger OpenAPI 3.0.
- `backend/src/middlewares/authMiddleware.js`, `rateLimitMiddleware.js`, `utils/urlSecurity.js`: `verifyToken` (HMAC `timingSafeEqual` + strict timestamp), `requireRole('admin')`, `createRateLimiter`, `validateTtnUrl` (SSRF guard).
- `backend/src/models/userModel.js`: truy vấn bảng `users`.

### Database (`backend/src/database/`) — 13 bảng chia 6 domain
| Module schema | Các bảng |
| :--- | :--- |
| `schema/identity.js` | `users`, `password_resets`, `registration_otps` |
| `schema/academics.js` | `student_schedules`, `student_grades` |
| `schema/campus.js` | `map_locations`, `campus_paths` |
| `schema/communications.js` | `news_cache`, `notifications` |
| `schema/safety.js` | `feedback`, `sos_alerts` |
| `schema/system.js` | `activity_logs`, `campus_knowledge` |

- `database/index.js`: orchestrator (`initializeDatabase`, tạo DB nếu chưa có, chạy `tables.js` → `seeders.js`).
- `database/tables.js` + `database/migrations/legacySchema.js`: tạo bảng và nâng cấp cột/index/FK idempotent (`safeAddColumn`, `safeAddIndex`).
- `database/seedData.js` & `database/seeders.js`: Admin mặc định, 40 địa điểm khuôn viên, 25 tuyến đường đi bộ nội khu.
- `database/schema_full.sql`: SQL tham chiếu đầy đủ.

### Routes & Controllers
| Prefix | Route file | Controller | Endpoints chính |
| :--- | :--- | :--- | :--- |
| `/api/auth` | `routes/authRoutes.js` | `authController.js` | `POST /register`, `/register-verify`, `/verify-register-otp`, `/login`, `/logout`, `/forgot-password`, `/verify-otp`, `/reset-password`; `GET /me`, `/profile`; `PUT /change-password` |
| `/api/student` | `routes/studentRoutes.js` | `studentController.js` | `GET/POST /grades(/:mssv)`, `/schedule(/:mssv)`; `POST/PUT/DELETE /schedule/custom(/:id)`; `GET/PUT /profile(/:mssv)` |
| `/api/campus` | `routes/campusRoutes.js` | `campusController.js` | `GET/POST /feedback`, `POST /sos`, `GET /map`, `/locations`, `/paths`, `/dashboard`, `/home/dashboard`, `/feedback/config`, `/sos/config`, `GET/POST/DELETE /notifications(/:id)` |
| `/api/general` | `routes/generalRoutes.js` | `generalController.js` | `GET/POST/DELETE /notifications(/:id)` |
| `/api/news` | `routes/newsRoutes.js` | `newsController.js` | `GET /`, `/announcements`, `/tintuc`, `/article-detail`, `/image-proxy`, `/download-attachment` |
| `/api/chat` | `routes/chatRoutes.js` | *(gọi `ragService`)* | `POST /ask` (rate limit 20 req/phút), `GET /suggestions` |
| `/api/admin` | `routes/adminRoutes.js` | `adminController.js` | `GET /stats`; CRUD `/users`, `/notifications`, `/locations`, `/paths`; `GET/PUT/DELETE /feedback`, `/sos`; `POST /locations/reset`, `/paths/reset` |

### Services (`backend/src/services/`)
- `cronService.js`: lịch đồng bộ `06:00, 12:00, 18:00` (`Asia/Ho_Chi_Minh`) + `INITIAL_STARTUP_CACHE`.
- `studentSyncService.js`: hàng đợi FIFO cào `www.ttn.edu.vn` (tối đa 3 concurrent, delay 200ms, dedup), Cache TTL (`TTL_GRADES_MS = 12h`, `TTL_SCHEDULE_MS = 24h`), `pruneStaleSchedules` (45 ngày).
- `studentService.js` + `studentScheduleUtils.js`: CRUD profile & lịch tùy chỉnh, parse bảng tuần.
- `scheduleService.js`: chuẩn hóa lịch học, nhận diện lớp Online / Google Meet, giải mã phòng `X.Y.Z`.
- `gradeService.js`: tính GPA hệ 4/10, tín chỉ tích lũy (chuẩn điểm `F`, `P`, `X`).
- `newsService.js`: đồng bộ RSS → HTML fallback (`svthongbao`, `mthongbao/thongbaosv`, `mthongbao/tintuc`), bóc tách chi tiết bài viết, ảnh gốc, PDF/DOCX.
- **Chatbot RAG (đã tách module):**
  - `ragService.js`: điều phối chính (Gemini REST `gemini-2.5-flash` / `gemini-3.5-flash-lite` + fallback).
  - `ragStudentContextService.js`: `getStudentSummaryFromMySQL` (hồ sơ, điểm, TKB, học phí, mục tiêu A full, phản ánh, SOS).
  - `ragResponseService.js`: `generateFallbackJSON`, `resolveArticleForReply` (gắn thẻ Xem tin + link + file đính kèm).
  - `ragTextUtils.js` (`stripVietnameseTones`, `parseWeekdayFromQuery`, `extractQueryTokens`, `serializeArticleForChat`) & `ragConstants.js` (`PERIOD_SCHEDULE_INFO`).
  - `vectorDbService.js`: bảng `campus_knowledge` + embeddings `gemini-embedding-001` + cosine similarity.

---

## 4. Bản đồ Frontend Mobile & Web (`frontend/`)

### Routing (`frontend/app/` — Expo Router v6)
- `app/_layout.tsx`: Root layout (`ThemeProvider`, `SafeAreaProvider`, Full Screen Android, Socket SOS listener toàn cục, `<SosAlertModal />`, sync widgets).
- `app/index.tsx`: Màn hình Splash mở app (ảnh nền khuôn viên + huy hiệu tròn + kiểm tra phiên `@auth_token`/`@auth_user`).
- `app/(auth)/`: `index.tsx` (Đăng nhập / Đăng ký OTP / Chế độ Khách), `forgot-password.tsx`.
- `app/(main)/_layout.tsx`: `<Tabs backBehavior="history">` (5 tab chính + 8 route ẩn `href: null`) + `<FloatingChatBot />` + prefetch dữ liệu nền.
- **Màn hình trong `app/(main)/`:**
  - `home/`: `index.tsx` (Trang chủ), `all_articles.tsx`, `home_detail.tsx` (đọc tin, tải PDF đính kèm).
  - `schedule/index.tsx`: Thời khóa biểu tuần/ngày & lịch cá nhân.
  - `map/index.tsx`: Bản đồ khuôn viên (Leaflet `iframe` trên Web / `WebView` trên Native) & chỉ đường Dijkstra.
  - `grades/`: `index.tsx` (Tổng kết GPA + Mục tiêu A full), `grades_detail.tsx` (bảng điểm thành phần).
  - `profile/`: `index.tsx`, `settings.tsx` (Dark/Light, Accent color, bản đồ vệ tinh, xóa cache), `change_password.tsx`.
  - `chat/index.tsx`: Trợ lý AI TTN Smart Bot.
  - `feedback/index.tsx`: 2 tab **Gửi ý kiến** (sao `FontAwesome` đặc) & **Lịch sử của tôi** (realtime Socket.IO).
  - `sos/index.tsx`: Phát tín hiệu SOS kèm GPS + 4 hotline.

### Modules dùng chung & Tính năng (`frontend/src/`)
- **Context & Styles:** `context/ThemeContext.tsx` (Light/Dark + 4 `ACCENT_PRESETS`), `constants/{appColors,glassStyles,globalStyles}.ts`, `styles/{common,screen}.styles.ts`.
- **Shared Components (`src/components/`):** `MainTabs.tsx` (`CustomBottomNav`, `useTabBarScrollHandler`, `setTabBarVisible`, `notifyAuthChanged`), `NavHeader.tsx`, `AuthHeader.tsx`, `GlassView.tsx`, `LoginRequiredCard.tsx`, `SosAlertModal.tsx`, `skeletons/*`.
- **Feature Folders (`src/features/`):**
  - `home/`: `HomeHeader`, `HomeNextClassCard`, `HomeGpaCard`, `HomeQuickActions`, `HomeAlertsSection`, `HomeAnnouncementsSection`, `HomeNewsSection`, `HomeNoticeModal`, `ArticleContentCard`, `utils/{gpaUtils,nextClassUtils,articleContent}.ts`.
  - `schedule/`: `ScheduleCard`, `ScheduleDayBar`, `ScheduleWeekBar`, `ScheduleCustomModal`, `ScheduleRoomDirectionModal` (sticky footer), `utils/{dateUtils,roomDirections}.ts`.
  - `grades/`: `CourseDetailModal`, `GpaGoalModal`, `utils/gpaGoalCalculator.ts`.
  - `map/`: `lazyLeaflet.ts` (`loadLeafletMapHtml`, `prewarmLeafletMap`), `leafletHtml.ts`, `leafletBundle.ts`, `campusPaths.ts`, `constants.ts`, `utils.ts`, `hooks/{useMapData,useMapGps}.ts`, `services/{mapCache,pathCache}.ts`, `components/{MapSearchBar,MapControlsOverlay,MapLocationDetailCard,MapLocationPickerModal,MapRouteStatusCard,MapTopGateSelector}.tsx`.
  - `chat/`: `FloatingChatBot`, `ChatMessageItem`, `ChatWelcomeView`, `ChatInputBar`, `ChatBotAvatar`, `ChatTypingDots`, `useStudentChatContext.ts`, `markdownUtils.tsx`.
  - `profile/`: `ProfileModals.tsx` (`ProfileEditForm`, `ProfileModals`).
- **Services & Utils (`src/services/`, `src/utils/`):**
  - `services/api/{client,authApi,studentApi,scheduleApi,campusApi,newsApi,chatApi}.ts` (export tập trung qua `services/api/index.ts` & `services/api.ts`).
  - `services/get_IPv4.ts`, `socketService.ts`, `permissionService.ts`, `notificationService.{native,web}.ts`, `widgetService.{native,web}.ts`.
  - `utils/{safeArea,safeLocation,webFocus}.ts`.
- **Android Widgets (`src/widgets/`):** `GradesWidget.tsx`, `ScheduleWidget.tsx`, `SosWidget.tsx`, `widgetData.ts`, `widgetTaskHandler.tsx`, `registerWidgets.ts`.

---

## 5. Bản đồ Web Admin Portal (`admin/`)

- `admin/server.js`: Express phục vụ `admin/dist/` tại `/` & `/portal`, cấp `window.__ENV__` tại `/env.js`.
- `admin/src/App.jsx`: Shell điều phối Auth, Socket.IO toàn cục, badges (`totalLocationsCount`, `unresolvedSosCount`), chuyển tab & tìm kiếm toàn cục.
- `admin/src/services/{api,socketService}.js`, `context/{Auth,Toast}Context.jsx`, `utils/formatters.js`, `constants/campusData.js`.
- `admin/src/components/`: `Sidebar.jsx`, `Topbar.jsx`, `ConfirmModal.jsx`, `ToastContainer.jsx`, `StarRatingBadge.jsx`.
- `admin/src/features/`:
  - `auth/LoginView.jsx`
  - `dashboard/DashboardPage.jsx` + `components/RecentActivityPanels.jsx`
  - `users/{UsersPage,UserModal}.jsx`
  - `locations/{LocationsAndSosPage,useLocationsAndSosData,CampusMapCard,SosMapCard,LocationModal,SavePathModal,ManagePathsModal}.jsx`
  - `notifications/{NotificationsPage,NotifEditModal}.jsx`
  - `feedback/{FeedbackPage,FeedbackDetailModal}.jsx`

---

## 6. Tra cứu nhanh: Cần sửa gì thì mở file nào?

| Yêu cầu / Lỗi | File cần mở ngay |
| :--- | :--- |
| Sửa giao diện mở app (Splash) | `frontend/app/index.tsx`, `frontend/app.json` (`expo-splash-screen`) |
| Sửa Trang chủ, Lớp tiếp theo, Thẻ GPA | `frontend/app/(main)/home/index.tsx`, `frontend/src/features/home/components/*`, `nextClassUtils.ts` |
| Sửa Bảng điểm / Giả lập Mục tiêu A full | `frontend/app/(main)/grades/index.tsx`, `frontend/src/features/grades/{components/GpaGoalModal.tsx,utils/gpaGoalCalculator.ts}`, `backend/src/services/gradeService.js` |
| Sửa Thời khóa biểu / Lớp Online / Meet | `frontend/app/(main)/schedule/index.tsx`, `frontend/src/features/schedule/*`, `backend/src/services/{scheduleService,studentScheduleUtils,studentSyncService}.js` |
| Sửa Bản đồ / GPS / Dẫn đường / Web iframe | `frontend/app/(main)/map/index.tsx`, `frontend/src/features/map/{leafletHtml.ts,lazyLeaflet.ts,hooks/useMapGps.ts,hooks/useMapData.ts}`, `frontend/src/utils/safeLocation.ts` |
| Sửa Chatbot AI / Thẻ Xem tin / RAG | `backend/src/services/{ragService,ragStudentContextService,ragResponseService,vectorDbService}.js`, `frontend/app/(main)/chat/index.tsx`, `frontend/src/features/chat/*` |
| Sửa Tin tức / Thông báo / File PDF đính kèm | `backend/src/services/newsService.js`, `backend/src/controllers/newsController.js`, `frontend/app/(main)/home/{home_detail,all_articles}.tsx` |
| Sửa Phản ánh & Số sao (App + Admin) | `frontend/app/(main)/feedback/index.tsx`, `backend/src/controllers/campusController.js`, `admin/src/features/feedback/*`, `admin/src/components/StarRatingBadge.jsx` |
| Sửa SOS Realtime & Cảnh báo Modal | `frontend/app/(main)/sos/index.tsx`, `frontend/src/components/SosAlertModal.tsx`, `frontend/src/services/{socketService,notificationService.native}.ts`, `admin/src/features/locations/SosMapCard.jsx` |
| Sửa Android Home Screen Widgets | `frontend/src/widgets/*`, `frontend/src/services/widgetService.native.ts`, `frontend/app.json` |
| Sửa giao diện / Layout Web Admin | `admin/src/index.css`, `admin/src/App.jsx`, `admin/src/components/{Sidebar,Topbar}.jsx`, `admin/src/features/*` (nhớ `npm run build`) |

---

## 7. Kiểm thử & Xác minh trước khi kết thúc

```bash
# 1. Toàn bộ regression suites (7 nhóm: database, schedule[4], apk_fixes[15], map, widgets, home, security)
node tests/run_all.js

# 2. Kiểm tra TypeScript & Lint Frontend
cd frontend && npx tsc --noEmit
cd frontend && npx eslint <edited-files>

# 3. Build production & test Admin Portal
cd admin && npm run build
node tests/apk_fixes/test_admin_react_migration.js
node tests/apk_fixes/test_admin_map_menu_cleanup.js
```
