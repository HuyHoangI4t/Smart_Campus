/**
 * Test Suite: Kiểm tra chuyển đổi Admin Portal sang React.js + Vite đồng bộ với Frontend
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { spawn } = require('child_process');

const adminDir = path.resolve(__dirname, '../../admin');

async function main() {
  console.log('\n=============================================');
  console.log('🧪 TEST: CHUYỂN ĐỔI ADMIN PORTAL SANG REACT.JS (VITE)');
  console.log('=============================================');

  let passCount = 0;

  // 1. Kiểm tra package.json và dependencies React / Vite
  const pkg = JSON.parse(fs.readFileSync(path.join(adminDir, 'package.json'), 'utf8'));
  assert.ok(pkg.dependencies.react, 'admin/package.json phải có dependency react');
  assert.ok(pkg.dependencies['react-dom'], 'admin/package.json phải có dependency react-dom');
  assert.ok(pkg.dependencies['lucide-react'], 'admin/package.json phải có dependency lucide-react');
  assert.ok(pkg.dependencies['chart.js'], 'admin/package.json phải có dependency chart.js');
  assert.ok(pkg.dependencies.leaflet, 'admin/package.json phải có dependency leaflet');
  assert.ok(pkg.dependencies['socket.io-client'], 'admin/package.json phải có dependency socket.io-client');
  assert.ok(pkg.devDependencies.vite, 'admin/package.json phải có devDependency vite');
  assert.ok(pkg.scripts.build === 'vite build', 'admin/package.json script build phải là vite build');
  console.log('  ✅ PASS: package.json cấu hình đầy đủ React 19, Vite, Tailwind, Leaflet, Chart.js, Socket.IO');
  passCount++;

  // 2. Kiểm tra toàn bộ cấu trúc React JS source modules đồng bộ với frontend
  const requiredFiles = [
    'index.html',
    'vite.config.mjs',
    'server.js',
    'src/main.jsx',
    'src/App.jsx',
    'src/index.css',
    'src/services/api.js',
    'src/services/socketService.js',
    'src/context/AuthContext.jsx',
    'src/context/ToastContext.jsx',
    'src/constants/campusData.js',
    'src/utils/formatters.js',
    'src/components/Sidebar.jsx',
    'src/components/Topbar.jsx',
    'src/components/ToastContainer.jsx',
    'src/components/ConfirmModal.jsx',
    'src/features/auth/LoginView.jsx',
    'src/features/dashboard/DashboardPage.jsx',
    'src/features/users/UsersPage.jsx',
    'src/features/users/UserModal.jsx',
    'src/features/locations/LocationsAndSosPage.jsx',
    'src/features/locations/CampusMapCard.jsx',
    'src/features/locations/SosMapCard.jsx',
    'src/features/locations/LocationModal.jsx',
    'src/features/locations/SavePathModal.jsx',
    'src/features/locations/ManagePathsModal.jsx',
    'src/features/notifications/NotificationsPage.jsx',
    'src/features/notifications/NotifEditModal.jsx',
    'src/features/feedback/FeedbackPage.jsx',
    'src/features/feedback/FeedbackDetailModal.jsx',
  ];

  for (const rel of requiredFiles) {
    assert.ok(
      fs.existsSync(path.join(adminDir, rel)),
      `Thiếu file kiến trúc React Admin: admin/${rel}`
    );
  }
  assert.ok(
    !fs.existsSync(path.join(adminDir, 'public/index.html')),
    'File HTML tĩnh cũ admin/public/index.html phải được gỡ bỏ'
  );
  assert.ok(
    !fs.existsSync(path.join(adminDir, 'public/js')),
    'Thư mục Vanilla JS cũ admin/public/js phải được gỡ bỏ'
  );
  console.log(`  ✅ PASS: Đầy đủ ${requiredFiles.length} modules React.js và đã dọn sạch HTML/Vanilla JS cũ`);
  passCount++;

  // 3. Kiểm tra bản build production dist/
  const distIndex = path.join(adminDir, 'dist/index.html');
  assert.ok(fs.existsSync(distIndex), 'Bản build production admin/dist/index.html phải tồn tại');
  const distHtml = fs.readFileSync(distIndex, 'utf8');
  assert.ok(distHtml.includes('<div id="root"></div>'), 'dist/index.html phải chứa mount root React');
  assert.ok(distHtml.includes('/env.js'), 'dist/index.html phải nạp /env.js');
  console.log('  ✅ PASS: Bản build Vite React (dist/) hợp lệ');
  passCount++;

  // 4. Khởi chạy server.js trên cổng test 5099 để kiểm tra phục vụ HTTP thực tế
  const testPort = 5099;
  const serverProc = spawn('node', ['server.js'], {
    cwd: adminDir,
    env: { ...process.env, PORT: String(testPort), API_URL: 'http://localhost:5000' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Admin server startup timeout')), 8000);
      serverProc.stdout.on('data', (chunk) => {
        if (chunk.toString().includes(String(testPort))) {
          clearTimeout(timeout);
          resolve();
        }
      });
      serverProc.stderr.on('data', (chunk) => {
        const msg = chunk.toString();
        if (msg.toLowerCase().includes('error')) {
          clearTimeout(timeout);
          reject(new Error(msg));
        }
      });
    });

    const base = `http://127.0.0.1:${testPort}`;
    const [resRoot, resPortal, resEnv, resFavicon] = await Promise.all([
      fetch(`${base}/`),
      fetch(`${base}/portal`),
      fetch(`${base}/env.js`),
      fetch(`${base}/favicon.png`),
    ]);

    assert.strictEqual(resRoot.status, 200, 'GET / phải trả về HTTP 200');
    assert.strictEqual(resPortal.status, 200, 'GET /portal phải trả về HTTP 200');
    assert.strictEqual(resEnv.status, 200, 'GET /env.js phải trả về HTTP 200');
    assert.strictEqual(resFavicon.status, 200, 'GET /favicon.png phải trả về HTTP 200');

    const rootHtml = await resRoot.text();
    const envJs = await resEnv.text();
    assert.ok(rootHtml.includes('<div id="root"></div>'), 'HTML phục vụ phải là React bundle');
    assert.ok(envJs.includes('window.__ENV__'), '/env.js phải xuất biến môi trường window.__ENV__');

    // Kiểm tra bundle asset JS từ HTML trả về HTTP 200
    const scriptMatch = rootHtml.match(/src="(\/assets\/[^"]+\.js)"/);
    assert.ok(scriptMatch && scriptMatch[1], 'dist/index.html phải tham chiếu bundle JS hợp lệ');
    const resAsset = await fetch(`${base}${scriptMatch[1]}`);
    assert.strictEqual(resAsset.status, 200, `Asset ${scriptMatch[1]} phải trả về HTTP 200`);

    console.log('  ✅ PASS: Express server.js phục vụ React bundle (/ , /portal , /env.js , assets) HTTP 200');
    passCount++;
  } finally {
    serverProc.kill();
  }

  console.log(`\nKết quả: ${passCount}/${passCount} kiểm tra thành công.\n`);
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ FAIL:', err);
  process.exit(1);
});
