// Campus & Utility Controller - Handled Feedback, SOS and Map locations
const db = require('../config/db');

// Helper to get mssv from request
const getMssvFromReq = (req) => {
  if (req.body && req.body.mssv) return req.body.mssv;
  if (req.body && req.body.msv) return req.body.msv;
  if (req.query && req.query.mssv) return req.query.mssv;
  if (req.query && req.query.msv) return req.query.msv;
  if (req.headers['x-mssv']) return req.headers['x-mssv'];
  if (req.headers['x-masv']) return req.headers['x-masv'];

  const authHeader = req.headers['authorization'];
  if (authHeader) {
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (token.startsWith('jwt-token-')) {
      const parts = token.split('-');
      if (parts.length >= 3 && parts[2]) {
        return parts[2];
      }
    }
    if (token && !token.includes(' ') && token.length <= 15) {
      return token;
    }
  }

  return 'Anonymous';
};

// Submit Feedback
exports.submitFeedback = async (req, res) => {
  const { title, content, category, rating } = req.body;
  const mssv = getMssvFromReq(req);

  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ success: false, message: 'Tiêu đề phản hồi là bắt buộc.' });
  }
  if (!content || typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({ success: false, message: 'Nội dung phản hồi là bắt buộc.' });
  }

  const cleanTitle = title.trim().slice(0, 255);
  const cleanContent = content.trim().slice(0, 3000);
  const cleanCat = (category && typeof category === 'string') ? category.trim().slice(0, 50) : 'Cơ sở vật chất';
  const cleanRating = Math.min(5, Math.max(1, parseInt(rating, 10) || 5));

  try {
    const feedbackTitle = cleanCat ? `[${cleanCat}] ${cleanTitle}` : cleanTitle;
    const [result] = await db.query(
      'INSERT INTO feedback (mssv, title, content, category, rating, status) VALUES (?, ?, ?, ?, ?, ?)',
      [mssv, feedbackTitle, cleanContent, cleanCat, cleanRating, 'Chờ tiếp nhận']
    );

    const newFeedbackData = {
      id: result.insertId,
      mssv,
      title: feedbackTitle,
      content: cleanContent,
      category: cleanCat,
      rating: cleanRating,
      createdAt: new Date()
    };

    // Bắn sự kiện Realtime qua Socket.IO tới Admin
    const io = req.app.get('io');
    if (io) {
      io.emit('new_feedback', newFeedbackData);
      io.emit('stats_update');
    }

    res.json({
      success: true,
      message: 'Gửi phản hồi thành công! Cảm ơn ý kiến đóng góp của bạn.',
      feedback: newFeedbackData
    });
  } catch (error) {
    console.error('Error in submitFeedback:', error);
    res.status(500).json({ success: false, message: 'Lỗi lưu phản hồi: ' + error.message, error: error.message });
  }
};

// Submit SOS
exports.submitSos = async (req, res) => {
  const { location, message, description, incidentType, latitude, longitude, lat, lng, client_id, device_id } = req.body;
  const mssv = getMssvFromReq(req);
  const sosLocation = (location && typeof location === 'string') ? location.trim().slice(0, 255) : 'Không rõ vị trí trong khuôn viên trường';
  const rawMsg = (description || message || 'Yêu cầu hỗ trợ khẩn cấp').toString().trim().slice(0, 1000);
  const alertMsg = incidentType ? `[${incidentType}] ${rawMsg}` : rawMsg;
  const cleanType = (incidentType && typeof incidentType === 'string') ? incidentType.trim().slice(0, 50) : 'Khẩn cấp';
  const sosLat = latitude !== undefined && latitude !== null ? Number(latitude) : (lat !== undefined && lat !== null ? Number(lat) : null);
  const sosLng = longitude !== undefined && longitude !== null ? Number(longitude) : (lng !== undefined && lng !== null ? Number(lng) : null);

  try {
    const [result] = await db.query(
      'INSERT INTO sos_alerts (mssv, location, latitude, longitude, message, incident_type, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [mssv, sosLocation, sosLat, sosLng, alertMsg, cleanType, 'Chờ xử lý']
    );

    // Lấy thông tin họ tên, SĐT, lớp của sinh viên để hiển thị ngay trên bảng điều khiển admin
    let user = null;
    if (mssv && mssv !== 'Anonymous') {
      const [uRows] = await db.query('SELECT ho_ten, so_dien_thoai, lop FROM users WHERE mssv = ? LIMIT 1', [mssv]);
      if (uRows.length > 0) user = uRows[0];
    }

    const newAlertData = {
      id: result.insertId,
      client_id: client_id || device_id || null,
      mssv,
      ho_ten: user ? user.ho_ten : 'Sinh viên',
      so_dien_thoai: user ? user.so_dien_thoai : null,
      lop: user ? user.lop : null,
      location: sosLocation,
      location_name: sosLocation,
      latitude: sosLat,
      longitude: sosLng,
      message: alertMsg,
      incidentType: cleanType,
      status: 'Chờ xử lý',
      created_at: new Date(),
      timestamp: new Date()
    };

    // Bắn sự kiện Realtime qua Socket.IO tới Admin (Ngay lập tức reo còi & chớp đỏ bản đồ)
    const io = req.app.get('io');
    if (io) {
      io.emit('new_sos', newAlertData);
      io.emit('stats_update');
    }

    res.json({
      success: true,
      message: 'Đã gửi tín hiệu SOS khẩn cấp thành công. Đội an ninh và y tế đã nhận được vị trí!',
      alert: newAlertData
    });
  } catch (error) {
    console.error('Error in submitSos:', error);
    res.status(500).json({ success: false, message: 'Lỗi gửi tín hiệu SOS: ' + error.message, error: error.message });
  }
};

// Bộ nhớ đệm RAM phục vụ tức thì cho các thực thể tĩnh / bán tĩnh (0.1ms)
let cachedMapLocations = null;
let mapLocationsCacheTime = 0;
const MAP_LOCATIONS_TTL = 5 * 60 * 1000; // 5 phút

let cachedCampusPaths = null;
let campusPathsCacheTime = 0;
const CAMPUS_PATHS_TTL = 10 * 60 * 1000; // 10 phút

// Hàm dọn cache chủ động khi Admin cập nhật dữ liệu
const invalidateMapCache = () => {
  cachedMapLocations = null;
  mapLocationsCacheTime = 0;
  cachedCampusPaths = null;
  campusPathsCacheTime = 0;
};
exports.invalidateMapCache = invalidateMapCache;

// Get Map Locations (với đầy đủ danh mục và phân tầng)
exports.getMapLocations = async (req, res) => {
  const CATEGORIES = ["Tất cả", "Giảng đường", "Học tập", "Phòng máy", "Dịch vụ", "Y tế", "Tiện ích", "WC", "Hành chính", "Ký túc xá"];
  res.setHeader('Cache-Control', 'public, max-age=300');

  // 1. Kiểm tra RAM Cache (0.1ms)
  if (cachedMapLocations && Date.now() - mapLocationsCacheTime < MAP_LOCATIONS_TTL) {
    return res.json({
      success: true,
      categories: CATEGORIES,
      locations: cachedMapLocations,
      isRamCached: true
    });
  }

  try {
    const [rows] = await db.query('SELECT * FROM map_locations ORDER BY id ASC');
    if (rows && rows.length > 0) {
      cachedMapLocations = rows;
      mapLocationsCacheTime = Date.now();
      return res.json({
        success: true,
        categories: CATEGORIES,
        locations: rows
      });
    }

    // Nếu bảng hoàn toàn trống chưa có dữ liệu, nạp ban đầu
    const { seedMapLocations } = require('../database/seeders');
    await seedMapLocations(db);
    const [freshRows] = await db.query('SELECT * FROM map_locations ORDER BY id ASC');
    cachedMapLocations = freshRows;
    mapLocationsCacheTime = Date.now();
    return res.json({
      success: true,
      categories: CATEGORIES,
      locations: freshRows
    });
  } catch (error) {
    console.error('Error in getMapLocations:', error);
    try {
      const [rows] = await db.query('SELECT * FROM map_locations ORDER BY id ASC');
      return res.json({ success: true, categories: CATEGORIES, locations: rows || [] });
    } catch {
      return res.status(500).json({ success: false, message: 'Lỗi tải danh sách địa điểm bản đồ' });
    }
  }
};

// Cấu hình danh mục Feedback
exports.getFeedbackConfig = (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json({
    success: true,
    categories: [
      "Cơ sở vật chất",
      "Chất lượng giảng dạy",
      "Căng tin & Dịch vụ",
      "An ninh & Gửi xe",
      "Thủ tục sinh viên",
      "Khác",
    ],
    defaultRating: 5
  });
};

// Lấy danh sách phản ánh đã gửi của sinh viên
exports.getMyFeedback = async (req, res) => {
  const mssv = getMssvFromReq(req);
  if (!mssv || mssv === 'Anonymous' || mssv === 'guest') {
    return res.json({ success: true, feedbacks: [] });
  }

  try {
    const [rows] = await db.query(
      'SELECT id, title, content, category, rating, status, created_at FROM feedback WHERE mssv = ? ORDER BY id DESC LIMIT 30',
      [mssv]
    );
    return res.json({ success: true, feedbacks: rows || [] });
  } catch (error) {
    console.error('Error in getMyFeedback:', error);
    return res.status(500).json({ success: false, message: 'Lỗi tải lịch sử phản ánh.', feedbacks: [] });
  }
};

// Cấu hình hotline và danh mục sự cố SOS
exports.getSosConfig = (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json({
    success: true,
    hotlines: [
      { label: "Bảo vệ & An ninh cơ sở", phone: "0329106783", icon: "shield" },
      { label: "Trạm Y tế sinh viên", phone: "0978269097", icon: "plus-circle" },
      { label: "Cấp cứu 115", phone: "0326896303", icon: "phone-call" },
      { label: "Cứu hỏa PCCC 114", phone: "0968372005", icon: "alert-octagon" },
    ],
    incidentTypes: [
      "Cần hỗ trợ y tế",
      "Sự cố an ninh / va chạm",
      "Chập điện / Hỏa hoạn",
      "Kẹt thang máy",
      "Khác",
    ]
  });
};

// Unified Home Dashboard API
exports.getDashboard = async (req, res) => {
  const mssv = getMssvFromReq(req);
  try {
    const isRealStudent = mssv && mssv !== 'Anonymous' && mssv !== 'guest';

    // Chạy song song tất cả các truy vấn DB bằng Promise.all (tăng tốc độ 4x)
    const [uResult, notifResult, fbResult, sosResult] = await Promise.all([
      isRealStudent ? db.query('SELECT mssv, ho_ten, email, lop, khoa FROM users WHERE mssv = ? LIMIT 1', [mssv]) : Promise.resolve([[]]),
      db.query('SELECT id, title, content, type, sender, date, created_at FROM notifications ORDER BY id DESC LIMIT 10'),
      isRealStudent ? db.query('SELECT id, title, content, category, status, created_at FROM feedback WHERE mssv = ? ORDER BY id DESC LIMIT 1', [mssv]) : Promise.resolve([[]]),
      isRealStudent ? db.query('SELECT id, location, message, incident_type, status, created_at FROM sos_alerts WHERE mssv = ? ORDER BY id DESC LIMIT 1', [mssv]) : Promise.resolve([[]]),
    ]);

    const uRows = uResult[0] || [];
    const notifRows = notifResult[0] || [];
    const userFeedback = (fbResult[0] && fbResult[0][0]) || null;
    const userSos = (sosResult[0] && sosResult[0][0]) || null;

    let studentInfo = { mssv: isRealStudent ? mssv : 'guest', ho_ten: isRealStudent ? ('Sinh viên ' + mssv) : 'Khách tham quan' };
    if (uRows.length > 0) {
      studentInfo = {
        mssv: uRows[0].mssv,
        ho_ten: uRows[0].ho_ten || ('Sinh viên ' + uRows[0].mssv),
        email: uRows[0].email,
        lop: uRows[0].lop,
        khoa: uRows[0].khoa
      };
    }

    const formatDateStr = (dateObj) => {
      if (!dateObj) return '';
      if (typeof dateObj === 'string' && /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dateObj.trim())) {
        return dateObj.trim();
      }
      try {
        const d = new Date(dateObj);
        if (isNaN(d.getTime())) return String(dateObj);
        return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
      } catch (e) {
        return String(dateObj);
      }
    };

    const validNotifs = (notifRows || []).filter(n => n && n.title && n.title.trim().length > 0);

    const notificationAlerts = [];

    // 1. Phản hồi CSVC của người dùng (chỉ hiện khi có gửi phản hồi thực tế)
    if (userFeedback) {
      const isResolved = userFeedback.status === 'Đã giải quyết';
      notificationAlerts.push({
        id: `fb-${userFeedback.id}`,
        type: 'feedback',
        variant: isResolved ? 'success' : 'warning',
        icon: isResolved ? 'check' : 'alert-triangle',
        title: isResolved
          ? 'Phản hồi CSVC đã được giải quyết'
          : `Phản hồi: ${userFeedback.title} (${userFeedback.status || 'Đang xử lý'})`,
        subtitle: formatDateStr(userFeedback.created_at),
        date: formatDateStr(userFeedback.created_at),
        status: userFeedback.status || 'Đang xử lý',
        content: userFeedback.content || 'Nội dung phản hồi của bạn đã được ghi nhận.',
        category: userFeedback.category,
        sender: 'Ban Quản lý CSVC',
        actionScreen: 'feedback'
      });
    }

    // 2. Tín hiệu SOS của người dùng (chỉ hiện khi có gửi SOS thực tế)
    if (userSos) {
      const isResolved = userSos.status === 'Đã xử lý' || userSos.status === 'Đã giải quyết';
      notificationAlerts.push({
        id: `sos-${userSos.id}`,
        type: 'sos',
        variant: isResolved ? 'success' : 'warning',
        icon: isResolved ? 'check' : 'alert-triangle',
        title: isResolved
          ? 'Tín hiệu SOS: Đã được xử lý an toàn'
          : `Tín hiệu SOS: ${userSos.status || 'Đang hỗ trợ'}`,
        subtitle: formatDateStr(userSos.created_at),
        date: formatDateStr(userSos.created_at),
        status: userSos.status || 'Chờ xử lý',
        content: userSos.message || 'Tín hiệu SOS khẩn cấp tại vị trí của bạn.',
        location: userSos.location || 'Khuôn viên trường',
        incident_type: userSos.incident_type || 'Khẩn cấp',
        sender: 'Đội An ninh & Bảo vệ trường',
        actionScreen: 'sos'
      });
    }

    // 3. Thông báo và cảnh báo phát từ nhà trường (chỉ hiện khi nhà trường có phát thông báo)
    validNotifs.forEach((notif) => {
      const isWarning = notif.type === 'urgent' || notif.type === 'warning';
      const isSuccess = notif.type === 'success' || notif.type === 'resolved';
      notificationAlerts.push({
        id: `notif-${notif.id}`,
        type: isWarning ? 'sos' : (isSuccess ? 'feedback' : 'school_notice'),
        variant: isWarning ? 'warning' : (isSuccess ? 'success' : 'info'),
        icon: isWarning ? 'alert-triangle' : (isSuccess ? 'check' : 'info'),
        title: notif.title,
        subtitle: formatDateStr(notif.created_at || notif.date),
        date: formatDateStr(notif.created_at || notif.date),
        status: isWarning ? 'Cảnh báo' : (isSuccess ? 'Đã giải quyết' : (notif.type === 'academic' ? 'Học vụ' : 'Thông báo')),
        content: notif.content || notif.title,
        sender: notif.sender || 'Ban Giám hiệu'
      });
    });

    res.json({
      success: true,
      student: studentInfo,
      alerts: notificationAlerts,
      notificationAlerts,
      quickActions: [
        { icon: "navigation", label: "Bản đồ", screen: "map", bg: "#F3F4F6", fg: "#0284C7" },
        { icon: "calendar", label: "Lịch học", screen: "schedule", bg: "#DBEAFE", fg: "#2563EB" },
        { icon: "message-square", label: "Phản hồi", screen: "feedback", bg: "#FEF3C7", fg: "#D97706" },
        { icon: "bar-chart-2", label: "Kết quả", screen: "grades", bg: "#D1FAE5", fg: "#059669" },
      ]
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi tải dashboard: ' + error.message });
  }
};

// Lấy danh sách mạng lưới đường đi nội bộ khuôn viên trường
exports.getCampusPaths = async (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  if (cachedCampusPaths && Date.now() - campusPathsCacheTime < CAMPUS_PATHS_TTL) {
    return res.json({
      success: true,
      count: cachedCampusPaths.length,
      paths: cachedCampusPaths,
      isRamCached: true
    });
  }

  try {
    const [rows] = await db.query('SELECT * FROM campus_paths ORDER BY id ASC');
    const paths = rows.map(r => {
      let coords = r.coordinates;
      if (typeof coords === 'string') {
        try {
          coords = JSON.parse(coords);
        } catch {
          coords = [];
        }
      }
      return {
        ...r,
        coordinates: Array.isArray(coords) ? coords : []
      };
    });
    cachedCampusPaths = paths;
    campusPathsCacheTime = Date.now();
    res.json({ success: true, count: paths.length, paths });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi tải mạng lưới đường nội bộ: ' + error.message });
  }
};

