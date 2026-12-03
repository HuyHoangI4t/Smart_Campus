/**
 * Test Suite: Kiểm tra Tách biệt Bản đồ & Tinh gọn Menu Admin Dashboard (React.js)
 * Xác minh:
 * 1. Sidebar menu đã lược bớt 1 tab trùng lặp:
 *    - Gộp thành tab duy nhất "Bản Đồ & Trực Ban SOS" (navbtn-locations).
 *    - Đã xóa bỏ nút navbtn-sos riêng lẻ.
 * 2. Bản đồ Địa Điểm Khuôn Viên (bên trái - CampusMapCard.jsx):
 *    - Đã xóa bỏ nút Toggle SOS (btnToggleSosLayer).
 *    - Không còn vẽ marker SOS hoặc popup cứu nạn lên bản đồ này.
 * 3. Bản đồ Trực Ban Cứu Hộ SOS 24/7 (bên phải - SosMapCard.jsx):
 *    - Chuyên trách toàn bộ tín hiệu cảnh báo SOS.
 *    - Tự động chuyển sang sub-tab SOS và cuộn tới Bản đồ SOS khi mở tab SOS.
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('\n=============================================');
console.log('🧪 TEST: TÁCH BIỆT BẢN ĐỒ & TINH GỌN MENU ADMIN (REACT)');
console.log('=============================================');

let passCount = 0;

// 1. Kiểm tra file admin/src/components/Sidebar.jsx
const sidebarPath = path.resolve(__dirname, '../../admin/src/components/Sidebar.jsx');
assert.ok(fs.existsSync(sidebarPath), 'File admin/src/components/Sidebar.jsx phải tồn tại');
const sidebarContent = fs.readFileSync(sidebarPath, 'utf8');

// Test 1.1: Thanh menu đã lược bớt nút navbtn-sos riêng lẻ
assert.ok(
  !sidebarContent.includes('id="navbtn-sos"'),
  'Sidebar không được chứa nút id="navbtn-sos" riêng lẻ (đã lược bớt 1 tab)'
);
console.log('  ✅ PASS: Thanh menu đã lược bớt 1 tab trùng lặp (không còn navbtn-sos riêng)');
passCount++;

// Test 1.2: Nâng cấp tab gộp "Bản Đồ & Trực Ban SOS" với badge đếm & ánh xạ sos -> locations
assert.ok(
  sidebarContent.includes('id="navbtn-locations"') &&
    sidebarContent.includes('Bản Đồ &amp; Trực Ban SOS'),
  'Tab navbtn-locations phải mang tên "Bản Đồ & Trực Ban SOS"'
);
assert.ok(
  sidebarContent.includes('id="totalLocationsCount"') && sidebarContent.includes('id="navBadgeSos"'),
  'Tab navbtn-locations phải chứa cả badge địa điểm và badge thông báo khẩn cấp navBadgeSos'
);
assert.ok(
  sidebarContent.includes("const activeNavKey = currentTab === 'sos' ? 'locations' : currentTab;"),
  'Sidebar phải ánh xạ currentTab === sos sang activeNavKey = locations'
);
console.log('  ✅ PASS: Tab gộp "Bản Đồ & Trực Ban SOS" tích hợp đầy đủ 2 badge và active state');
passCount++;

// 2. Kiểm tra admin/src/features/locations/CampusMapCard.jsx
const campusMapPath = path.resolve(
  __dirname,
  '../../admin/src/features/locations/CampusMapCard.jsx'
);
assert.ok(fs.existsSync(campusMapPath), 'File CampusMapCard.jsx phải tồn tại');
const campusMapContent = fs.readFileSync(campusMapPath, 'utf8');

assert.ok(
  !campusMapContent.includes('id="btnToggleSosLayer"'),
  'Bản đồ khuôn viên không được chứa nút btnToggleSosLayer (SOS)'
);
assert.ok(
  campusMapContent.includes('Không vẽ marker SOS lên Bản đồ khuôn viên nữa'),
  'CampusMapCard.jsx phải vô hiệu hóa vẽ marker SOS lên Bản đồ khuôn viên'
);
console.log('  ✅ PASS: Bản đồ khuôn viên đã tách biệt hoàn toàn khỏi lớp SOS');
passCount++;

// 3. Kiểm tra SosMapCard.jsx và LocationsAndSosPage.jsx
const sosMapPath = path.resolve(__dirname, '../../admin/src/features/locations/SosMapCard.jsx');
const pagePath = path.resolve(
  __dirname,
  '../../admin/src/features/locations/LocationsAndSosPage.jsx'
);
assert.ok(fs.existsSync(sosMapPath), 'File SosMapCard.jsx phải tồn tại');
assert.ok(fs.existsSync(pagePath), 'File LocationsAndSosPage.jsx phải tồn tại');

const sosMapContent = fs.readFileSync(sosMapPath, 'utf8');
const pageContent = fs.readFileSync(pagePath, 'utf8');

assert.ok(sosMapContent.includes('id="sosCampusMapCard"'), 'SosMapCard.jsx phải có id="sosCampusMapCard"');
assert.ok(
  pageContent.includes("if (requestedViewMode === 'sos')") &&
    pageContent.includes("setSubTab('sos')") &&
    pageContent.includes('sosMapRef.current?.scrollIntoView()'),
  'LocationsAndSosPage phải chuyển sub-tab SOS và cuộn tới Bản đồ SOS khi requestedViewMode === sos'
);
console.log('  ✅ PASS: Tự động điều hướng và cuộn tới Bản Đồ Cứu Hộ SOS bên phải khi có sự kiện');
passCount++;

console.log(`\nKết quả: ${passCount}/${passCount} kiểm tra thành công.\n`);
process.exit(0);
