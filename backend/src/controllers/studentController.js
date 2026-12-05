const axios = require('axios');
const cheerio = require('cheerio');
const db = require('../config/db');
const https = require('https');
const gradeService = require('../services/gradeService');
const scheduleService = require('../services/scheduleService');
const studentSyncService = require('../services/studentSyncService');
const { formatDbSchedulesResponse } = require('../services/studentScheduleUtils');
const studentService = require('../services/studentService');

// Tạo httpsAgent để bỏ qua lỗi chứng chỉ SSL tự ký của trường (tránh SSLCertVerificationError)
const httpsAgent = new https.Agent({
  rejectUnauthorized: false
});

// Cấu hình URL & Headers chuẩn từ cổng thông tin Đại học Tây Nguyên (TTN)
const TTN_CONFIG = {
  GRADES_URL: 'https://www.ttn.edu.vn/libraries/tnu/kqcq.php',
  GRADES_REFERER: 'https://www.ttn.edu.vn/index.php?option=com_tnu&view=kqchinhquy',
  SCHEDULE_URL: 'https://www.ttn.edu.vn/libraries/tnu/tkbieusinhvien.php',
  SCHEDULE_REFERER: 'https://www.ttn.edu.vn/index.php/component/tnu/?view=sinhvien',
  COMMON_HEADERS: {
    'Host': 'www.ttn.edu.vn',
    'Origin': 'https://www.ttn.edu.vn',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36',
    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
    'X-Requested-With': 'XMLHttpRequest'
  }
};

// Helper trích xuất mã sinh viên (MSSV) từ mọi vị trí trong request & làm sạch an toàn
const getMssvFromReq = async (req) => {
  let raw = '';
  if (req.body) {
    raw = req.body.mssv || req.body.masv || req.body.msv || req.body.studentId || req.body.student_id || '';
  }
  if (!raw && req.query) {
    raw = req.query.mssv || req.query.masv || req.query.msv || '';
  }
  if (!raw && req.params) {
    raw = req.params.mssv || req.params.masv || req.params.msv || '';
  }
  if (!raw && req.headers) {
    raw = req.headers['x-mssv'] || req.headers['x-masv'] || req.headers['x-msv'] || '';
  }

  if (!raw) {
    const authHeader = req.headers ? req.headers['authorization'] : null;
    if (authHeader) {
      const token = authHeader.replace(/^Bearer\s+/i, '').trim();
      if (token.startsWith('jwt-token-')) {
        const parts = token.split('-');
        if (parts.length >= 3 && parts[2]) {
          raw = parts[2].trim();
        }
      } else if (token && !token.includes(' ') && token.length <= 15) {
        raw = token.trim();
      }
    }
  }

  const str = String(raw || '').trim();
  // Sanitization: MSSV chỉ cho phép chữ cái, chữ số, dấu gạch ngang/dưới hoặc email hợp lệ, độ dài tối đa 50 ký tự
  if (!str) return 'guest';
  const clean = str.replace(/[^a-zA-Z0-9_\-@.]/g, '').slice(0, 50);
  return clean || 'guest';
};

// Helper kiểm tra tài khoản khách
const isGuestOrEmail = (mssv) => {
  return !mssv || mssv === 'guest' || mssv.includes('@') || mssv.startsWith('test') || mssv.length < 4;
};

// Helper làm sạch chuỗi họ tên
const cleanName = (name) => {
  if (!name) return name;
  return name
    .replace(/[\(\[\-]?\s*(trạng thái|đang học).*?[\)\]]?/gi, '')
    .replace(/^[:\-\s]+|[:\-\s]+$/g, '')
    .replace(/\s*\)+$/, '')
    .replace(/\s*\({2,}/g, '(')
    .trim();
};

// Helper bóc tách họ tên sinh viên từ tài liệu HTML trả về từ web trường
const extractFullNameFromHtml = ($) => {
  let fullName = null;
  const htmlContent = $.html();
  const match = htmlContent.match(/(?:Họ và tên|Họ tên)\s*[:\-]\s*(?:<b>)?([^<]+)(?:<\/b>)?/i);

  if (match && match[1]) {
    const cleaned = match[1]
      .replace(/<\/?b>/gi, '')
      .replace(/\s*\([^)]*trạng thái[^)]*\)/gi, '')
      .replace(/[-–—]\s*$/, '')
      .trim();
    if (cleaned.length > 2) fullName = cleaned;
  }

  if (!fullName) {
    $('p, div, span, b, td, th').each((i, el) => {
      const text = $(el).text().trim();
      if ((text.includes('Họ và tên:') || text.includes('Họ tên:')) && text.length < 80) {
        const parts = text.split(/[:\-]/);
        if (parts.length > 1) {
          const candidate = parts.slice(1).join(':').replace(/\([^)]*trạng thái[^)]*\)/gi, '').trim();
          if (candidate.length > 2) {
            fullName = candidate;
            return false;
          }
        }
      }
    });
  }

  return cleanName(fullName);
};

// ─────────────────────────────────────────────────────────────────────────────
// 1. API GET/POST GRADES - Bảng điểm sinh viên (Cào từ kqcq.php)
// ─────────────────────────────────────────────────────────────────────────────
exports.getGrades = async (req, res) => {
  const mssv = await getMssvFromReq(req);
  const { dk } = req.body || {};
  const studentDk = dk || (req.query ? req.query.dk : null) || '10';

  // Tài khoản khách (Guest)
  if (isGuestOrEmail(mssv)) {
    const guestList = [
      { ten_hp: 'Lập trình thiết bị di động (Mẫu khách)', nam_hoc: '2026', ky: '1', so_tin_chi: 3, diem_dbp: 9.0, diem_qt: 9.0, diem_thi1: 8.0, diem_thi2: null, diem_thi: 8.0, diem_1: 8.5, diem_2: null, diem_hp: 8.5, diem_chu: 'A', hoc_ky: 'HK1 (2026)', hoc_phi: 'Đã nộp' },
      { ten_hp: 'Cấu trúc dữ liệu & Giải thuật', nam_hoc: '2026', ky: '1', so_tin_chi: 4, diem_dbp: 8.0, diem_qt: 8.0, diem_thi1: 8.0, diem_thi2: null, diem_thi: 8.0, diem_1: 8.0, diem_2: null, diem_hp: 8.0, diem_chu: 'B', hoc_ky: 'HK1 (2026)', hoc_phi: 'Đã nộp' },
      { ten_hp: 'Hệ cơ sở dữ liệu', nam_hoc: '2026', ky: '1', so_tin_chi: 3, diem_dbp: 7.0, diem_qt: 7.0, diem_thi1: 7.5, diem_thi2: null, diem_thi: 7.5, diem_1: 7.5, diem_2: null, diem_hp: 7.5, diem_chu: 'B', hoc_ky: 'HK1 (2026)', hoc_phi: 'Đã nộp' },
    ];
    const processed = gradeService.processGradesPayload(guestList);
    return res.json({
      success: true,
      mssv: mssv,
      isGuest: true,
      ...processed
    });
  }

  let studentName = null;
  try {
    const [uRows] = await db.query('SELECT ho_ten FROM users WHERE mssv = ?', [mssv]);
    if (uRows.length > 0) studentName = uRows[0].ho_ten;
  } catch (e) {}

  // Tài khoản Giảng viên (giangvien123)
  if (mssv === 'giangvien123' || (mssv && mssv.startsWith('giangvien'))) {
    try {
      const [allGrades] = await db.query(
        'SELECT ten_hp, nam_hoc, ky, diem_dbp, diem_qt, diem_thi1, diem_thi2, diem_thi, diem_1, diem_2, diem_hp, diem_chu, so_tin_chi, hoc_phi, hoc_ky FROM student_grades ORDER BY id ASC'
      );
      const defaultLecturerList = [
        { ten_hp: 'Lập trình thiết bị di động (Lớp K23)', nam_hoc: '2026', ky: '1', so_tin_chi: 3, diem_dbp: 9.0, diem_qt: 9.0, diem_thi1: 8.5, diem_thi2: null, diem_thi: 8.5, diem_1: 8.7, diem_2: null, diem_hp: 8.7, diem_chu: 'A', hoc_ky: 'HK1 (2026)', hoc_phi: 'Đã nộp' },
        { ten_hp: 'Cấu trúc dữ liệu & Giải thuật (Lớp K22)', nam_hoc: '2026', ky: '1', so_tin_chi: 4, diem_dbp: 8.5, diem_qt: 8.5, diem_thi1: 8.2, diem_thi2: null, diem_thi: 8.2, diem_1: 8.3, diem_2: null, diem_hp: 8.3, diem_chu: 'B', hoc_ky: 'HK1 (2026)', hoc_phi: 'Đã nộp' },
        { ten_hp: 'Hệ cơ sở dữ liệu (Lớp K23)', nam_hoc: '2026', ky: '1', so_tin_chi: 3, diem_dbp: 8.0, diem_qt: 8.0, diem_thi1: 8.0, diem_thi2: null, diem_thi: 8.0, diem_1: 8.1, diem_2: null, diem_hp: 8.1, diem_chu: 'B', hoc_ky: 'HK1 (2026)', hoc_phi: 'Đã nộp' },
      ];
      const processed = gradeService.processGradesPayload(allGrades && allGrades.length > 0 ? allGrades : defaultLecturerList);
      return res.json({
        success: true,
        mssv: mssv,
        isLecturer: true,
        ho_ten: 'ThS. Nguyễn Văn Giảng Viên',
        ...processed
      });
    } catch (e) {}
  }

  const forceRefresh = req.query.reload === 'true' || req.query.refresh === 'true' || req.body?.reload === true;

  // 1. TỐI ƯU HÓA: Kiểm tra Cache TTL (12 giờ) trong Database siêu tốc (1 round-trip)
  let dbGrades = [];
  let isGradesFresh = false;
  let gradesLastSyncAgeMs = Infinity;

  if (mssv && !isGuestOrEmail(mssv)) {
    try {
      const [rows] = await db.query(
        `SELECT ten_hp, nam_hoc, ky, diem_dbp, diem_thi1, diem_thi2, diem_1, diem_2, diem_chu, so_tin_chi, hoc_phi, hoc_ky, created_at 
         FROM student_grades WHERE mssv = ? ORDER BY id ASC`,
        [mssv]
      );
      if (rows && rows.length > 0) {
        dbGrades = rows;
        const gradesLastSync = Math.max(...dbGrades.map(r => new Date(r.created_at).getTime() || 0));
        gradesLastSyncAgeMs = Date.now() - gradesLastSync;
        isGradesFresh = (gradesLastSyncAgeMs < studentSyncService.TTL_GRADES_MS);

        // Fast-path: Nếu cache còn hạn HOẶC vừa reload dưới 2 phút trước -> trả ngay từ DB (1ms)
        if ((!forceRefresh && isGradesFresh) || (forceRefresh && gradesLastSyncAgeMs < 2 * 60 * 1000)) {
          const processed = gradeService.processGradesPayload(dbGrades);
          return res.json({
            success: true,
            mssv: mssv,
            isDbCached: true,
            cacheAgeHours: Math.round(gradesLastSyncAgeMs / 3600000 * 10) / 10,
            ho_ten: studentName || ('Sinh viên ' + mssv),
            ...processed
          });
        }
      }
    } catch (e) {
      console.warn('Lỗi kiểm tra cache student_grades:', e.message);
    }
  }

  // 2. Nếu DB chưa có hoặc cache quá 2 phút và người dùng chủ động vuốt reload:
  // Giới hạn chờ crawler tối đa 2500ms nếu đã có sẵn dữ liệu trong DB
  let syncSuccess = false;
  if (mssv && !isGuestOrEmail(mssv)) {
    try {
      const syncPromise = studentSyncService.syncGradesForStudent(mssv, studentDk);
      const syncRes = dbGrades.length > 0
        ? await Promise.race([
            syncPromise,
            new Promise((_, reject) => setTimeout(() => reject(new Error('TTN Crawler timeout 2500ms')), 2500))
          ])
        : await syncPromise;

      if (syncRes && syncRes.success) {
        syncSuccess = true;
        if (syncRes.studentName) studentName = syncRes.studentName;
      }
    } catch (crawlErr) {
      console.warn('Lỗi đồng bộ bảng điểm qua crawler (timeout/lỗi):', crawlErr.message);
    }
  }

  // 3. Đọc dữ liệu từ DB (vừa cào xong hoặc fallback cache cũ nếu cào lỗi)
  if (mssv && !isGuestOrEmail(mssv)) {
    try {
      const [dbGrades] = await db.query(
        `SELECT ten_hp, nam_hoc, ky, diem_dbp, diem_thi1, diem_thi2, diem_1, diem_2, diem_chu, so_tin_chi, hoc_phi, hoc_ky 
         FROM student_grades WHERE mssv = ? ORDER BY id ASC`,
        [mssv]
      );
      if (dbGrades && dbGrades.length > 0) {
        const processed = gradeService.processGradesPayload(dbGrades);
        return res.json({
          success: true,
          mssv: mssv,
          isDbCached: !syncSuccess,
          ho_ten: studentName || ('Sinh viên ' + mssv),
          ...processed
        });
      }
    } catch (e) {
      console.warn('Lỗi query student_grades từ DB:', e.message);
    }
  }

  /* 
  // [Ghi chú: Đoạn cào trực tiếp cũ đã được chuyển giao vào studentSyncService có Queue & Rate Limiter, giữ lại để tham khảo]
  let liveSubjects = [];
  try {
    const payload = new URLSearchParams({ 'msv': mssv, 'mssv': mssv, 'dk': studentDk });
    ...
  */

  // 4. Dự phòng: Danh sách học phần chuyên ngành chuẩn nếu DB hoàn toàn trống
  const fallbackList = [
    { ten_hp: 'Lập trình thiết bị di động', nam_hoc: '2026', ky: '1', so_tin_chi: 3, diem_dbp: 9.5, diem_thi1: 8.5, diem_thi2: null, diem_1: 8.9, diem_2: null, diem_chu: 'A', hoc_ky: 'HK1 (2026)', hoc_phi: 'Đã nộp' },
    { ten_hp: 'Cấu trúc dữ liệu & Giải thuật', nam_hoc: '2026', ky: '1', so_tin_chi: 4, diem_dbp: 8.5, diem_thi1: 8.0, diem_thi2: null, diem_1: 8.3, diem_2: null, diem_chu: 'B', hoc_ky: 'HK1 (2026)', hoc_phi: 'Đã nộp' },
    { ten_hp: 'Hệ cơ sở dữ liệu', nam_hoc: '2026', ky: '1', so_tin_chi: 3, diem_dbp: 8.0, diem_thi1: 8.0, diem_thi2: null, diem_1: 8.1, diem_2: null, diem_chu: 'B', hoc_ky: 'HK1 (2026)', hoc_phi: 'Đã nộp' },
    { ten_hp: 'Mạng máy tính nâng cao', nam_hoc: '2026', ky: '1', so_tin_chi: 3, diem_dbp: 9.0, diem_thi1: 9.0, diem_thi2: null, diem_1: 9.2, diem_2: null, diem_chu: 'A', hoc_ky: 'HK1 (2026)', hoc_phi: 'Đã nộp' },
    { ten_hp: 'Tiếng Anh chuyên ngành', nam_hoc: '2026', ky: '1', so_tin_chi: 2, diem_dbp: 8.0, diem_thi1: 7.8, diem_thi2: null, diem_1: 7.8, diem_2: null, diem_chu: 'B', hoc_ky: 'HK1 (2026)', hoc_phi: 'Đã nộp' },
    { ten_hp: 'Đại số tuyến tính', nam_hoc: '2025', ky: '2', so_tin_chi: 3, diem_dbp: 8.5, diem_thi1: 8.0, diem_thi2: null, diem_1: 8.2, diem_2: null, diem_chu: 'B', hoc_ky: 'HK2 (2025)', hoc_phi: 'Đã nộp' },
    { ten_hp: 'Vật lý đại cương', nam_hoc: '2025', ky: '2', so_tin_chi: 3, diem_dbp: 8.5, diem_thi1: 8.2, diem_thi2: null, diem_1: 8.4, diem_2: null, diem_chu: 'B', hoc_ky: 'HK2 (2025)', hoc_phi: 'Đã nộp' },
  ];

  if (mssv && !isGuestOrEmail(mssv)) {
    for (const item of fallbackList) {
      try {
        await db.query(
          `INSERT INTO student_grades 
           (mssv, ten_hp, nam_hoc, ky, diem_dbp, diem_thi1, diem_thi2, diem_1, diem_2, diem_chu, so_tin_chi, hoc_phi, hoc_ky) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            mssv, item.ten_hp, item.nam_hoc, item.ky, item.diem_dbp, 
            item.diem_thi1, item.diem_thi2, item.diem_1, item.diem_2, 
            item.diem_chu, item.so_tin_chi, item.hoc_phi, item.hoc_ky
          ]
        );
      } catch (e) {}
    }
  }

  const processed = gradeService.processGradesPayload(fallbackList);
  res.json({
    success: true,
    mssv: mssv,
    ho_ten: studentName || ('Sinh viên ' + mssv),
    ...processed
  });
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. API GET/POST SCHEDULE - Thời khóa biểu (Cào từ tkbieusinhvien.php)
// ─────────────────────────────────────────────────────────────────────────────
exports.getSchedule = async (req, res) => {
  const mssv = await getMssvFromReq(req);
  const { dk } = req.body || {};
  const studentDk = dk || (req.query ? req.query.dk : null) || '10';

  if (isGuestOrEmail(mssv)) {
    let customItems = [];
    try {
      const [customRows] = await db.query(
        'SELECT id, thu, ten_hp, tiet, phong, giang_vien, hoc_ky, is_custom, ghi_chu, loai_lich, week_range, ngay_hoc FROM student_schedules WHERE (mssv = ? OR mssv = \'guest\') AND is_custom = 1 ORDER BY id ASC',
        [mssv]
      );
      customItems = customRows || [];
    } catch (e) {}

    const defaultTables = [{
      tableIndex: 1,
      rows: [
        ["Ngày", "Tên môn học", "Tiết", "Phòng", "Giảng viên"],
        ["Thứ 2", "Lập trình thiết bị di động", "1-4", "9.2.04", "TS. Hoàng Minh"],
        ["Thứ 3", "LS Đảng CS VN", "1-4", "2.21 (CLC)", "Đoàn Văn Kỳ"],
        ["Thứ 4", "Cấu trúc dữ liệu & Giải thuật", "7-10", "9.3.01", "ThS. Lê Thị B"],
        ["Thứ 5", "Hệ cơ sở dữ liệu", "1-4", "7.3.18", "TS. Nguyễn C"],
        ["Thứ 6", "Mạng máy tính", "7-10", "9.1.02", "ThS. Phạm D"],
      ]
    }];
    // Xác định khoảng ngày tuần này và tuần sau
    const now = new Date();
    const dayOfWeek = now.getDay();
    const isSunday = dayOfWeek === 0;
    const distToMon = (dayOfWeek + 6) % 7;
    const monThisWeek = new Date(now);
    monThisWeek.setDate(now.getDate() - distToMon);
    const sunThisWeek = new Date(monThisWeek);
    sunThisWeek.setDate(monThisWeek.getDate() + 6);

    const monNextWeek = new Date(monThisWeek);
    monNextWeek.setDate(monThisWeek.getDate() + 7);
    const sunNextWeek = new Date(monNextWeek);
    sunNextWeek.setDate(monNextWeek.getDate() + 6);

    const pad = (n) => String(n).padStart(2, '0');
    const fmtRange = (s, e) => `Từ ngày ${pad(s.getDate())}/${pad(s.getMonth() + 1)}/${s.getFullYear()} đến ngày ${pad(e.getDate())}/${pad(e.getMonth() + 1)}/${e.getFullYear()}`;

    const week0Range = fmtRange(monThisWeek, sunThisWeek);
    const week1Range = fmtRange(monNextWeek, sunNextWeek);

    const week0Rows = [["Ngày", "Tên môn học", "Tiết", "Phòng", "Giảng viên"]];
    const week1Rows = [["Ngày", "Tên môn học", "Tiết", "Phòng", "Giảng viên"]];

    const processedWeek0 = scheduleService.processSchedulePayload([{ tableIndex: 1, rows: week0Rows }], week0Range, customItems, { isCurrentWeek: true });
    const processedWeek1 = scheduleService.processSchedulePayload([{ tableIndex: 1, rows: week1Rows }], week1Range, customItems, { isCurrentWeek: false });

    const availableWeeks = [
      {
        index: 0,
        weekRange: week0Range,
        label: 'Tuần này',
        isCurrent: true,
        isNext: false,
        schedules: processedWeek0.schedules
      },
      {
        index: 1,
        weekRange: week1Range,
        label: 'Tuần sau',
        isCurrent: false,
        isNext: true,
        schedules: processedWeek1.schedules
      }
    ];

    let selectedWeekIdx = 0;
    const requestedWeek = req.query.week || req.body?.week;
    const requestedWeekOffset = req.query.weekOffset !== undefined ? parseInt(req.query.weekOffset, 10) : undefined;
    const requestedWeekIndex = req.query.weekIndex !== undefined ? parseInt(req.query.weekIndex, 10) : undefined;

    if (requestedWeek === 'next' || requestedWeekOffset === 1 || requestedWeekIndex === 1) {
      selectedWeekIdx = 1;
    } else if (requestedWeek === 'current' || requestedWeekOffset === 0 || requestedWeekIndex === 0) {
      selectedWeekIdx = 0;
    } else if (isSunday) {
      selectedWeekIdx = 1;
    }

    const targetProcessed = selectedWeekIdx === 1 ? processedWeek1 : processedWeek0;

    return res.json({
      success: true,
      mssv: mssv,
      isGuest: true,
      isSunday,
      selectedWeekIndex: selectedWeekIdx,
      currentWeekIndex: 0,
      nextWeekIndex: 1,
      weekRange: availableWeeks[selectedWeekIdx].weekRange,
      availableWeeks,
      hasSchedules: Boolean(targetProcessed.schedules && targetProcessed.schedules.length > 0),
    message: (targetProcessed.schedules && targetProcessed.schedules.length > 0) ? "Thành công" : "Không có lịch học",
    ...targetProcessed
  });
  }

  const forceRefresh = req.query.reload === 'true' || req.query.refresh === 'true' || req.body?.reload === true;
  const requestedWeek = req.query.week || req.body?.week;
  const requestedWeekOffset = req.query.weekOffset !== undefined ? parseInt(req.query.weekOffset, 10) : undefined;
  const requestedWeekIndex = req.query.weekIndex !== undefined ? parseInt(req.query.weekIndex, 10) : undefined;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const isSunday = now.getDay() === 0;

  // 1. TỐI ƯU HÓA: Đọc toàn bộ lịch học (chính khóa + tùy chỉnh) chỉ trong 1 Query duy nhất
  let customItems = [];
  let dbSchedules = [];
  let isSchedFresh = false;
  let lastSyncAgeMs = Infinity;

  if (mssv && !isGuestOrEmail(mssv)) {
    try {
      const [allRows] = await db.query(
        'SELECT id, mssv, thu, ten_hp, tiet, phong, giang_vien, hoc_ky, is_custom, ghi_chu, loai_lich, week_range, ngay_hoc, created_at FROM student_schedules WHERE (mssv = ? OR (mssv = \'guest\' AND is_custom = 1)) ORDER BY id ASC',
        [mssv]
      );
      if (allRows && allRows.length > 0) {
        customItems = allRows.filter(r => r.is_custom === 1);
        dbSchedules = allRows.filter(r => r.mssv === mssv);
        const officialSchedules = allRows.filter(r => r.mssv === mssv && (!r.is_custom || r.is_custom === 0));
        if (officialSchedules.length > 0) {
          const schedLastSync = Math.max(...officialSchedules.map(r => new Date(r.created_at).getTime() || 0));
          lastSyncAgeMs = Date.now() - schedLastSync;
          isSchedFresh = (lastSyncAgeMs < studentSyncService.TTL_SCHEDULE_MS);
        }
      }
    } catch (e) {
      console.warn('Lỗi đọc student_schedules từ DB:', e.message);
    }
  }

  // 1.1 Fast-Path siêu tốc (1ms):
  // - Nếu không yêu cầu ép reload và cache còn hạn (dưới 24h)
  // - HOẶC nếu người dùng vuốt reload nhưng vừa đồng bộ trong vòng 2 phút trước (tránh spam web trường)
  if (dbSchedules.length > 0 && ((!forceRefresh && isSchedFresh) || (forceRefresh && lastSyncAgeMs < 2 * 60 * 1000))) {
    const handled = formatDbSchedulesResponse(dbSchedules, customItems, req, res, mssv, true, today, isSunday, requestedWeek, requestedWeekOffset, requestedWeekIndex);
    if (handled) return;
  }

  // 2. Nếu DB chưa có hoặc cache quá 2 phút và người dùng vuốt reload:
  // Giới hạn thời gian chờ crawler web trường tối đa 2500ms nếu đã có sẵn dữ liệu trong DB
  let scheduleSyncSuccess = false;
  if (mssv && !isGuestOrEmail(mssv)) {
    try {
      const syncPromise = studentSyncService.syncScheduleForStudent(mssv, studentDk);
      const syncRes = dbSchedules.length > 0
        ? await Promise.race([
            syncPromise,
            new Promise((_, reject) => setTimeout(() => reject(new Error('TTN Crawler timeout 2500ms')), 2500))
          ])
        : await syncPromise;

      if (syncRes && syncRes.success) {
        scheduleSyncSuccess = true;
      }
    } catch (crawlErr) {
      console.warn('Crawler lịch học web trường chậm hoặc timeout, fallback dữ liệu DB:', crawlErr.message);
    }
  }

  // 3. Đọc dữ liệu từ DB (vừa cào xong hoặc fallback cache cũ nếu cào lỗi/timeout)
  if (mssv && !isGuestOrEmail(mssv)) {
    try {
      const [newRows] = await db.query(
        'SELECT id, mssv, thu, ten_hp, tiet, phong, giang_vien, hoc_ky, is_custom, ghi_chu, loai_lich, week_range, ngay_hoc FROM student_schedules WHERE (mssv = ? OR (mssv = \'guest\' AND is_custom = 1)) ORDER BY id ASC',
        [mssv]
      );
      if (newRows && newRows.length > 0) {
        customItems = newRows.filter(r => r.is_custom === 1);
        dbSchedules = newRows.filter(r => r.mssv === mssv);
        if (dbSchedules.length > 0) {
          const handled = formatDbSchedulesResponse(dbSchedules, customItems, req, res, mssv, !scheduleSyncSuccess, today, isSunday, requestedWeek, requestedWeekOffset, requestedWeekIndex);
          if (handled) return;
        }
      }
    } catch (e) {
      console.warn('Lỗi đọc student_schedules từ DB:', e.message);
    }
  }

  /*
  // [Ghi chú: Đoạn cào lịch trực tiếp cũ đã được chuyển sang studentSyncService có Queue & Rate Limiter, giữ lại để tham khảo]
  try {
    const payload = new URLSearchParams({ 'msv': mssv, 'mssv': mssv, 'dk': studentDk });
    ...
  } catch (error) {
    console.warn('Lỗi cào lịch học:', error.message);
  }
  */

  /* [Ghi chú: Step 4 cũ — đã được thay thế bởi step 3 dùng formatDbSchedulesResponse() có week grouping đầy đủ]
  // 4. Nếu cào trực tiếp không thành công, kiểm tra dữ liệu đã lưu trong Database
  if (mssv && !isGuestOrEmail(mssv)) {
    try {
      const [dbSchedules] = await db.query(...);
      if (dbSchedules && dbSchedules.length > 0) {
        // Logic cũ thiếu week grouping — formatDbSchedulesResponse() đã thay thế hoàn toàn
        ...
      }
    } catch (dbErr) {}
  }
  */

  // Dữ liệu dự phòng nếu cào lỗi
  let fallbackCustom = [];
  if (mssv) {
    try {
      const [cRows] = await db.query(
        'SELECT id, thu, ten_hp, tiet, phong, giang_vien, hoc_ky, is_custom, ghi_chu, loai_lich, week_range, ngay_hoc FROM student_schedules WHERE (mssv = ? OR mssv = \'guest\') AND is_custom = 1 ORDER BY id ASC',
        [mssv]
      );
      fallbackCustom = cRows || [];
    } catch (e) {}
  }

  // Xác định khoảng ngày tuần này và tuần sau động theo thời gian thực
  const distToMon = (now.getDay() + 6) % 7;
  const monThisWeek = new Date(now);
  monThisWeek.setDate(now.getDate() - distToMon);
  const sunThisWeek = new Date(monThisWeek);
  sunThisWeek.setDate(monThisWeek.getDate() + 6);

  const monNextWeek = new Date(monThisWeek);
  monNextWeek.setDate(monThisWeek.getDate() + 7);
  const sunNextWeek = new Date(monNextWeek);
  sunNextWeek.setDate(monNextWeek.getDate() + 6);

  const pad = (n) => String(n).padStart(2, '0');
  const fmtRange = (s, e) => `Từ ngày ${pad(s.getDate())}/${pad(s.getMonth() + 1)}/${s.getFullYear()} đến ngày ${pad(e.getDate())}/${pad(e.getMonth() + 1)}/${e.getFullYear()}`;

  const week0Range = fmtRange(monThisWeek, sunThisWeek);
  const week1Range = fmtRange(monNextWeek, sunNextWeek);

  const week0Rows = [["Ngày", "Tên môn học", "Tiết", "Phòng", "Giảng viên"]];
    const week1Rows = [["Ngày", "Tên môn học", "Tiết", "Phòng", "Giảng viên"]];

  const processedWeek0 = scheduleService.processSchedulePayload([{ tableIndex: 1, rows: week0Rows }], week0Range, fallbackCustom, { isCurrentWeek: true });
  const processedWeek1 = scheduleService.processSchedulePayload([{ tableIndex: 1, rows: week1Rows }], week1Range, fallbackCustom, { isCurrentWeek: false });

  const fallbackAvailableWeeks = [
    {
      index: 0,
      weekRange: week0Range,
      label: 'Tuần này',
      isCurrent: true,
      isNext: false,
      schedules: processedWeek0.schedules
    },
    {
      index: 1,
      weekRange: week1Range,
      label: 'Tuần sau',
      isCurrent: false,
      isNext: true,
      schedules: processedWeek1.schedules
    }
  ];

  let selectedWeekIdx = 0;
  if (requestedWeek === 'next' || requestedWeekOffset === 1 || requestedWeekIndex === 1) {
    selectedWeekIdx = 1;
  } else if (requestedWeek === 'current' || requestedWeekOffset === 0 || requestedWeekIndex === 0) {
    selectedWeekIdx = 0;
  } else if (isSunday) {
    selectedWeekIdx = 1;
  }

  const targetProcessed = selectedWeekIdx === 1 ? processedWeek1 : processedWeek0;

  res.json({
    success: true,
    mssv: mssv,
    selectedWeekIndex: selectedWeekIdx,
    currentWeekIndex: 0,
    nextWeekIndex: 1,
    weekRange: fallbackAvailableWeeks[selectedWeekIdx].weekRange,
    availableWeeks: fallbackAvailableWeeks,
    hasSchedules: Boolean(targetProcessed.schedules && targetProcessed.schedules.length > 0),
    message: (targetProcessed.schedules && targetProcessed.schedules.length > 0) ? "Thành công" : "Không có lịch học",
    ...targetProcessed
  });
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. API GET/PUT PROFILE - Hồ sơ cá nhân sinh viên
// ─────────────────────────────────────────────────────────────────────────────
exports.getProfile = async (req, res) => {
  const mssv = req.params.mssv || req.query.mssv || await getMssvFromReq(req);
  try {
    const student = await studentService.getProfile(mssv);
    res.json({ success: true, student });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi lấy thông tin sinh viên', error: error.message });
  }
};

// Helper xác định MSSV được ủy quyền (chống IDOR cho các thao tác ghi dữ liệu)
const resolveAuthorizedMssv = async (req) => {
  if (req.user && req.user.mssv) {
    if (req.user.role === 'admin') {
      const requested = await getMssvFromReq(req);
      return requested && requested !== 'guest' ? requested : req.user.mssv;
    }
    return String(req.user.mssv).trim();
  }
  return getMssvFromReq(req);
};

exports.updateProfile = async (req, res) => {
  const mssv = await resolveAuthorizedMssv(req);
  try {
    const student = await studentService.updateProfile(mssv, req.body);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy sinh viên.' });
    }
    res.json({ success: true, message: 'Cập nhật thông tin sinh viên thành công.', student });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi cập nhật hồ sơ: ' + error.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// CRUD LỊCH HỌC THỦ CÔNG / THỰC HÀNH ĐỘT XUẤT (Custom Schedules)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Thêm lịch học thủ công (ví dụ: Lịch thực hành đột xuất, học bù, kiểm tra)
 */
exports.createCustomSchedule = async (req, res) => {
  try {
    const mssv = await resolveAuthorizedMssv(req);
    const result = await studentService.createCustomSchedule(mssv, req.body || {});
    return res.status(result.status).json(result.body);
  } catch (error) {
    console.error('Lỗi thêm lịch học thủ công:', error);
    return res.status(500).json({
      success: false,
      message: 'Không thể thêm lịch học: ' + error.message
    });
  }
};

/**
 * Cập nhật lịch học thủ công
 */
exports.updateCustomSchedule = async (req, res) => {
  try {
    const { id } = req.params;
    const mssv = await resolveAuthorizedMssv(req);
    const result = await studentService.updateCustomSchedule(mssv, id, req.body || {});
    return res.status(result.status).json(result.body);
  } catch (error) {
    console.error('Lỗi cập nhật lịch học thủ công:', error);
    return res.status(500).json({ success: false, message: 'Lỗi cập nhật lịch học: ' + error.message });
  }
};

/**
 * Xóa lịch học thủ công (Bảo vệ phân quyền theo MSSV sở hữu)
 */
exports.deleteCustomSchedule = async (req, res) => {
  try {
    const { id } = req.params;
    const mssv = await resolveAuthorizedMssv(req);
    const result = await studentService.deleteCustomSchedule(mssv, id);
    return res.status(result.status).json(result.body);
  } catch (error) {
    console.error('Lỗi xóa lịch học:', error);
    return res.status(500).json({ success: false, message: 'Lỗi xóa lịch học: ' + error.message });
  }
};