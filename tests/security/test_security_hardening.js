/**
 * Security Hardening & Optimization Regression Suite
 * Kiểm tra các lớp bảo vệ đã vá:
 * 1. SSRF URL Validator (validateTtnUrl & isPrivateOrLocalHostname)
 * 2. Auth Token Verification (strict timestamp, HMAC timingSafeEqual, malformed tokens)
 * 3. Rate Limiter Middleware (in-memory bounded window, 429 + Retry-After)
 * 4. Static Security & Caching Contracts (no admin backdoor, no plaintext 123456 auto-create,
 *    protected cron/student write routes, OWASP headers, Cache-Control)
 */

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const { validateTtnUrl, isPrivateOrLocalHostname } = require(path.join(ROOT, 'backend/src/utils/urlSecurity'));
const { createRateLimiter } = require(path.join(ROOT, 'backend/src/middlewares/rateLimitMiddleware'));

// Mock UserModel before requiring authMiddleware so test runs offline without DB
const userModelPath = require.resolve(path.join(ROOT, 'backend/src/models/userModel'));
const fakeUsers = {
  '23103023': { id: 101, mssv: '23103023', role: 'sinh_vien', ho_ten: 'Test Student' },
  'admin': { id: 1, mssv: 'admin', role: 'admin', ho_ten: 'Admin User' }
};
require.cache[userModelPath] = {
  id: userModelPath,
  filename: userModelPath,
  loaded: true,
  exports: {
    findByMssv: async (m) => fakeUsers[String(m)] || null,
    findById: async (id) => Object.values(fakeUsers).find(u => String(u.id) === String(id)) || null
  }
};
const { verifyToken, requireRole } = require(path.join(ROOT, 'backend/src/middlewares/authMiddleware'));

const JWT_SECRET = process.env.JWT_SECRET || 'smartcampus_secret_key_2026_secure';

function signToken(identifier, role, timestamp) {
  const sig = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${identifier}:${role}:${timestamp}`)
    .digest('hex')
    .slice(0, 16);
  return `jwt-token-${identifier}-${timestamp}-${sig}`;
}

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    body: null,
    headers,
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; }
  };
}

async function runTests() {
  let passed = 0;

  // ── 1. SSRF / URL Security Validator ────────────────────────────────────────
  console.log('1. Kiểm tra SSRF URL Validator (urlSecurity.js)...');
  assert.strictEqual(validateTtnUrl('https://www.ttn.edu.vn/images/news/a.jpg').valid, true);
  assert.strictEqual(validateTtnUrl('https://ttn.edu.vn/index.php/thong-bao').valid, true);
  assert.strictEqual(validateTtnUrl('http://sub.ttn.edu.vn/file.pdf').valid, true);

  const blockedUrls = [
    'http://127.0.0.1/admin',
    'http://localhost:5000/api/admin/stats',
    'http://169.254.169.254/latest/meta-data/',
    'http://10.0.0.1/internal',
    'http://192.168.1.1/router',
    'http://172.16.0.5/secret',
    'https://evil.com/ttn.edu.vn',
    'https://ttn.edu.vn.evil.com/x.png',
    'file:///etc/passwd',
    'javascript:alert(1)',
    'https://user:pass@www.ttn.edu.vn/a.jpg',
    'https://www.ttn.edu.vn:8080/a.jpg',
    ''
  ];
  for (const bad of blockedUrls) {
    const res = validateTtnUrl(bad);
    assert.strictEqual(res.valid, false, `Phải chặn URL không an toàn: ${bad}`);
  }
  assert.strictEqual(isPrivateOrLocalHostname('169.254.169.254'), true);
  assert.strictEqual(isPrivateOrLocalHostname('localhost'), true);
  assert.strictEqual(isPrivateOrLocalHostname('www.ttn.edu.vn'), false);
  passed++;
  console.log('   ✅ SSRF URL Validator hoạt động chính xác (chặn 13 vector tấn công, cho phép *.ttn.edu.vn)');

  // ── 2. Auth Token Verification Middleware ───────────────────────────────────
  console.log('2. Kiểm tra verifyToken & requireRole (authMiddleware.js)...');

  // Missing header -> 401
  {
    const res = createMockRes();
    let nextCalled = false;
    await verifyToken({ headers: {} }, res, () => { nextCalled = true; });
    assert.strictEqual(nextCalled, false);
    assert.strictEqual(res.statusCode, 401);
  }

  // Zero timestamp bypass attempt -> 401
  {
    const token = signToken('23103023', 'sinh_vien', '0');
    const res = createMockRes();
    let nextCalled = false;
    await verifyToken({ headers: { authorization: `Bearer ${token}` } }, res, () => { nextCalled = true; });
    assert.strictEqual(nextCalled, false, 'Phải chặn token có timestamp = 0');
    assert.strictEqual(res.statusCode, 401);
  }

  // Expired token (> 30 days) -> 401
  {
    const oldTs = String(Date.now() - 31 * 24 * 60 * 60 * 1000);
    const token = signToken('23103023', 'sinh_vien', oldTs);
    const res = createMockRes();
    let nextCalled = false;
    await verifyToken({ headers: { authorization: `Bearer ${token}` } }, res, () => { nextCalled = true; });
    assert.strictEqual(nextCalled, false, 'Phải chặn token đã quá hạn 30 ngày');
    assert.strictEqual(res.statusCode, 401);
  }

  // Tampered signature -> 401
  {
    const ts = String(Date.now());
    const valid = signToken('23103023', 'sinh_vien', ts);
    const tampered = valid.slice(0, -1) + (valid.endsWith('0') ? '1' : '0');
    const res = createMockRes();
    let nextCalled = false;
    await verifyToken({ headers: { authorization: `Bearer ${tampered}` } }, res, () => { nextCalled = true; });
    assert.strictEqual(nextCalled, false, 'Phải chặn token bị sửa chữ ký');
    assert.strictEqual(res.statusCode, 401);
  }

  // Valid token -> next() & req.user populated
  {
    const ts = String(Date.now());
    const token = signToken('23103023', 'sinh_vien', ts);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createMockRes();
    let nextCalled = false;
    await verifyToken(req, res, () => { nextCalled = true; });
    assert.strictEqual(nextCalled, true, 'Token hợp lệ phải được chấp nhận');
    assert.strictEqual(req.user.mssv, '23103023');

    // RBAC check: student cannot access admin route
    const rbacRes = createMockRes();
    let rbacNext = false;
    requireRole('admin')(req, rbacRes, () => { rbacNext = true; });
    assert.strictEqual(rbacNext, false);
    assert.strictEqual(rbacRes.statusCode, 403);
  }
  passed++;
  console.log('   ✅ Auth Middleware chặn thành công token giả/hết hạn/timestamp=0 và phân quyền RBAC chuẩn');

  // ── 3. Rate Limiter Middleware ──────────────────────────────────────────────
  console.log('3. Kiểm tra Rate Limiter Middleware (rateLimitMiddleware.js)...');
  {
    const limiter = createRateLimiter({ windowMs: 60000, max: 3, keyPrefix: 'test-sec' });
    limiter._reset();

    for (let i = 1; i <= 3; i++) {
      const req = { headers: {}, ip: '10.20.30.40' };
      const res = createMockRes();
      let ok = false;
      limiter(req, res, () => { ok = true; });
      assert.strictEqual(ok, true, `Request thứ ${i}/3 phải đi qua`);
      assert.strictEqual(res.headers['x-ratelimit-limit'], '3');
    }

    const req4 = { headers: {}, ip: '10.20.30.40' };
    const res4 = createMockRes();
    let ok4 = false;
    limiter(req4, res4, () => { ok4 = true; });
    assert.strictEqual(ok4, false, 'Request thứ 4 phải bị chặn 429');
    assert.strictEqual(res4.statusCode, 429);
    assert.ok(Number(res4.headers['retry-after']) >= 1, 'Phải trả về header Retry-After');
    limiter._reset();
  }
  passed++;
  console.log('   ✅ Rate Limiter chặn chính xác sau ngưỡng max và trả về HTTP 429 + Retry-After');

  // ── 4. Static Security & Optimization Contracts ─────────────────────────────
  console.log('4. Kiểm tra các ràng buộc bảo mật & tối ưu trên source code...');

  const authControllerSrc = fs.readFileSync(path.join(ROOT, 'backend/src/controllers/authController.js'), 'utf8');
  assert.ok(
    !authControllerSrc.includes("password === 'admin123' || password === '123456'"),
    'authController.js không được chứa backdoor admin123/123456'
  );

  const studentServiceSrc = fs.readFileSync(path.join(ROOT, 'backend/src/services/studentService.js'), 'utf8');
  assert.ok(
    !studentServiceSrc.includes("'123456'"),
    'studentService.js không được tự tạo tài khoản với mật khẩu plaintext 123456'
  );

  const newsControllerSrc = fs.readFileSync(path.join(ROOT, 'backend/src/controllers/newsController.js'), 'utf8');
  assert.ok(newsControllerSrc.includes('validateTtnUrl'), 'newsController.js phải kiểm tra SSRF bằng validateTtnUrl');
  assert.ok(newsControllerSrc.includes('maxRedirects'), 'newsController.js phải giới hạn maxRedirects');

  const serverSrc = fs.readFileSync(path.join(ROOT, 'backend/src/server.js'), 'utf8');
  assert.ok(serverSrc.includes("app.disable('x-powered-by')"), 'server.js phải tắt header X-Powered-By');
  assert.ok(
    serverSrc.includes("app.post('/api/cron/sync', verifyToken, requireRole('admin')"),
    'POST /api/cron/sync phải được bảo vệ bởi verifyToken + requireRole(admin)'
  );
  assert.ok(serverSrc.includes('origin: allowedCorsOrigins'), 'server.js phải áp dụng allowedCorsOrigins cho HTTP CORS');

  const studentRoutesSrc = fs.readFileSync(path.join(ROOT, 'backend/src/routes/studentRoutes.js'), 'utf8');
  assert.ok(studentRoutesSrc.includes("router.put('/profile', verifyToken"), 'PUT /api/student/profile phải yêu cầu verifyToken');
  assert.ok(studentRoutesSrc.includes("router.post('/schedule/custom', verifyToken"), 'POST /api/student/schedule/custom phải yêu cầu verifyToken');

  const authRoutesSrc = fs.readFileSync(path.join(ROOT, 'backend/src/routes/authRoutes.js'), 'utf8');
  assert.ok(authRoutesSrc.includes('createRateLimiter'), 'authRoutes.js phải gắn rate limiter');

  const campusRoutesSrc = fs.readFileSync(path.join(ROOT, 'backend/src/routes/campusRoutes.js'), 'utf8');
  assert.ok(campusRoutesSrc.includes('createRateLimiter'), 'campusRoutes.js phải gắn rate limiter cho feedback/sos');

  const campusControllerSrc = fs.readFileSync(path.join(ROOT, 'backend/src/controllers/campusController.js'), 'utf8');
  assert.ok(campusControllerSrc.includes("Cache-Control', 'public, max-age=300'"), 'campusController.js phải cấu hình Cache-Control cho dữ liệu bản đồ/cấu hình');

  const adminServerSrc = fs.readFileSync(path.join(ROOT, 'admin/server.js'), 'utf8');
  assert.ok(adminServerSrc.includes("app.disable('x-powered-by')"), 'admin/server.js phải tắt X-Powered-By');
  assert.ok(adminServerSrc.includes('X-Content-Type-Options'), 'admin/server.js phải có OWASP security headers');
  assert.ok(adminServerSrc.includes('immutable: true'), 'admin/server.js phải bật immutable caching cho Vite assets');

  passed++;
  console.log('   ✅ Toàn bộ ràng buộc bảo mật & tối ưu caching đều đạt chuẩn');

  console.log(`\n🎉 SECURITY HARDENING SUITE PASSED (${passed}/4 nhóm kiểm thử)!`);
}

runTests().catch((err) => {
  console.error('❌ SECURITY TEST FAILED:', err);
  process.exit(1);
});
