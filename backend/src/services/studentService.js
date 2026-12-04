const db = require('../config/db');
const scheduleService = require('./scheduleService');
const studentSyncService = require('./studentSyncService');

const DEFAULT_AVATAR = 'https://cdn-icons-png.flaticon.com/512/3135/3135715.png';

function isGuestOrEmail(mssv) {
  return !mssv || mssv === 'guest' || mssv.includes('@') || mssv.startsWith('test') || mssv.length < 4;
}

function cleanTime(raw) {
  let value = String(raw || 'Ca học').trim();
  while (/^tiết\s+tiết/i.test(value)) {
    value = value.replace(/^tiết\s+/i, '');
  }
  return value.startsWith('Tiết') || value.includes(':') ? value : `Tiết ${value}`;
}

function formatCustomSchedule(row) {
  const direction = scheduleService.parseRoomDirections(row.phong);
  const dayNum = scheduleService.getDayNumber(row.thu);
  return {
    id: row.id,
    course: row.ten_hp,
    code: row.thu,
    time: cleanTime(row.tiet),
    room: row.phong,
    day: row.thu,
    dayNum,
    lecturer: row.giang_vien || '',
    direction,
    isCustom: true,
    note: row.ghi_chu || '',
    type: row.loai_lich || 'dot_xuat',
    ngay_hoc: row.ngay_hoc || null,
    date: row.ngay_hoc || null,
    week_range: row.week_range || null,
  };
}

async function getProfile(mssv) {
  let [rows] = await db.query(
    'SELECT id, mssv, ho_ten, email, so_dien_thoai, lop, khoa, avatar FROM users WHERE mssv = ?',
    [mssv]
  );
  let user = rows.length > 0 ? rows[0] : null;

  if ((!user || !user.ho_ten || user.ho_ten.startsWith('Sinh viên') || user.ho_ten === 'Sinh viên') && mssv && !isGuestOrEmail(mssv)) {
    try {
      const syncPromise = studentSyncService.syncGradesForStudent(mssv);
      const syncResult = await Promise.race([
        syncPromise,
        new Promise((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      if (syncResult && syncResult.studentName) {
        if (user) {
          user.ho_ten = syncResult.studentName;
        } else {
          await db.query(
            'INSERT INTO users (mssv, ho_ten, email, password) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE ho_ten = ?',
            [mssv, syncResult.studentName, `${mssv}@sv.ttn.edu.vn`, '123456', syncResult.studentName]
          );
          const [refetched] = await db.query(
            'SELECT id, mssv, ho_ten, email, so_dien_thoai, lop, khoa, avatar FROM users WHERE mssv = ?',
            [mssv]
          );
          if (refetched.length > 0) user = refetched[0];
        }
      }
    } catch (error) {
      console.warn('Lỗi auto-sync họ tên sinh viên trong getProfile:', error.message);
    }
  }

  if (!user) {
    const name = `Sinh viên ${mssv}`;
    return {
      mssv,
      ho_ten: name,
      fullName: name,
      email: `${mssv}@sv.ttn.edu.vn`,
      so_dien_thoai: 'Chưa cập nhật',
      phone: 'Chưa cập nhật',
      lop: 'Kỹ thuật phần mềm K23',
      khoa: 'Công nghệ Thông tin',
      avatar: DEFAULT_AVATAR,
    };
  }

  const name = user.ho_ten || `Sinh viên ${user.mssv}`;
  const phone = user.so_dien_thoai || 'Chưa cập nhật';
  return {
    id: user.id,
    mssv: user.mssv,
    ho_ten: name,
    fullName: name,
    email: user.email || `${user.mssv}@sv.ttn.edu.vn`,
    so_dien_thoai: phone,
    phone,
    lop: user.lop || 'Kỹ thuật phần mềm K23',
    khoa: user.khoa || 'Công nghệ Thông tin',
    avatar: user.avatar || DEFAULT_AVATAR,
  };
}

async function updateProfile(mssv, profile = {}) {
  const {
    ho_ten,
    fullName,
    email,
    so_dien_thoai,
    phone,
    lop,
    khoa,
    avatar,
    avatar_url,
    avatarUrl,
  } = profile;
  const [existing] = await db.query(
    'SELECT ho_ten, email, so_dien_thoai, lop, khoa, avatar FROM users WHERE mssv = ? LIMIT 1',
    [mssv]
  );
  if (existing.length === 0) return null;

  const current = existing[0];
  const updatedName = (ho_ten !== undefined ? ho_ten : fullName) || current.ho_ten || `Sinh viên ${mssv}`;
  const updatedEmail = email !== undefined ? email : current.email;
  const updatedPhone = (so_dien_thoai !== undefined ? so_dien_thoai : phone) || current.so_dien_thoai || '';
  const updatedLop = lop !== undefined ? lop : current.lop;
  const updatedKhoa = khoa !== undefined ? khoa : current.khoa;
  const incomingAvatar = avatar !== undefined ? avatar : (avatar_url !== undefined ? avatar_url : avatarUrl);
  const updatedAvatar = incomingAvatar !== undefined ? incomingAvatar : (current.avatar || DEFAULT_AVATAR);

  await db.query(
    'UPDATE users SET ho_ten = ?, email = ?, so_dien_thoai = ?, lop = ?, khoa = ?, avatar = ? WHERE mssv = ?',
    [updatedName, updatedEmail, updatedPhone, updatedLop, updatedKhoa, updatedAvatar, mssv]
  );
  return {
    mssv,
    ho_ten: updatedName,
    fullName: updatedName,
    email: updatedEmail,
    so_dien_thoai: updatedPhone,
    phone: updatedPhone,
    lop: updatedLop,
    khoa: updatedKhoa,
    avatar: updatedAvatar,
  };
}

async function createCustomSchedule(mssv, schedule = {}) {
  const { ten_hp, thu, tiet, phong, giang_vien, ghi_chu, loai_lich, ngay_hoc, week_range } = schedule;
  if (!ten_hp || !phong) {
    return {
      status: 400,
      body: { success: false, message: 'Vui lòng cung cấp đầy đủ tên môn/hoạt động và phòng học.' },
    };
  }

  const normalizedDate = scheduleService.normalizeDateVN(ngay_hoc);
  let finalDay = thu ? thu.trim() : '';
  if (!finalDay && normalizedDate) {
    finalDay = scheduleService.getDayNameFromDate(normalizedDate) || 'Thứ 2';
  } else if (!finalDay) {
    finalDay = 'Thứ 2';
  }
  let finalWeekRange = week_range ? week_range.trim() : null;
  if (!finalWeekRange && normalizedDate) {
    finalWeekRange = scheduleService.getWeekRangeFromDate(normalizedDate);
  }

  const [result] = await db.query(
    `INSERT INTO student_schedules (mssv, ma_hp, ten_hp, thu, tiet, phong, giang_vien, hoc_ky, is_custom, ghi_chu, loai_lich, week_range, ngay_hoc)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
    [
      mssv || 'guest',
      'TH-CUSTOM',
      ten_hp.trim(),
      finalDay,
      (tiet || 'Ca học').trim(),
      phong.trim(),
      (giang_vien || '').trim(),
      'HK1 (2025-2026)',
      (ghi_chu || '').trim(),
      (loai_lich || 'dot_xuat').trim(),
      finalWeekRange,
      normalizedDate || null,
    ]
  );

  return {
    status: 200,
    body: {
      success: true,
      message: 'Thêm lịch học thành công!',
      data: formatCustomSchedule({
        id: result.insertId,
        ten_hp: ten_hp.trim(),
        thu: finalDay,
        tiet,
        phong: phong.trim(),
        giang_vien: (giang_vien || '').trim(),
        ghi_chu: (ghi_chu || '').trim(),
        loai_lich: (loai_lich || 'dot_xuat').trim(),
        ngay_hoc: normalizedDate || null,
        week_range: finalWeekRange,
      }),
    },
  };
}

async function updateCustomSchedule(mssv, id, schedule = {}) {
  const { ten_hp, thu, tiet, phong, giang_vien, ghi_chu, loai_lich, ngay_hoc, week_range } = schedule;
  if (!id) {
    return { status: 400, body: { success: false, message: 'Thiếu ID lịch học cần cập nhật' } };
  }

  const normalizedDate = ngay_hoc !== undefined ? scheduleService.normalizeDateVN(ngay_hoc) : undefined;
  let finalDay = thu !== undefined ? thu.trim() : undefined;
  if (finalDay === undefined && normalizedDate) {
    finalDay = scheduleService.getDayNameFromDate(normalizedDate);
  }
  let finalWeekRange = week_range !== undefined ? week_range.trim() : undefined;
  if (finalWeekRange === undefined && normalizedDate) {
    finalWeekRange = scheduleService.getWeekRangeFromDate(normalizedDate);
  }

  if (!mssv || mssv === 'guest') {
    return {
      status: 401,
      body: { success: false, message: 'Yêu cầu đăng nhập để cập nhật lịch học cá nhân.' },
    };
  }

  const query = `UPDATE student_schedules SET
    ten_hp = COALESCE(?, ten_hp),
    thu = COALESCE(?, thu),
    tiet = COALESCE(?, tiet),
    phong = COALESCE(?, phong),
    giang_vien = COALESCE(?, giang_vien),
    ghi_chu = COALESCE(?, ghi_chu),
    loai_lich = COALESCE(?, loai_lich),
    ngay_hoc = COALESCE(?, ngay_hoc),
    week_range = COALESCE(?, week_range)
    WHERE id = ? AND is_custom = 1 AND mssv = ?`;
  const params = [
    ten_hp !== undefined ? ten_hp.trim() : null,
    finalDay !== undefined ? finalDay : null,
    tiet !== undefined ? tiet.trim() : null,
    phong !== undefined ? phong.trim() : null,
    giang_vien !== undefined ? giang_vien.trim() : null,
    ghi_chu !== undefined ? ghi_chu.trim() : null,
    loai_lich !== undefined ? loai_lich.trim() : null,
    normalizedDate !== undefined ? normalizedDate : null,
    finalWeekRange !== undefined ? finalWeekRange : null,
    id,
    mssv,
  ];
  const [result] = await db.query(query, params);
  if (result.affectedRows === 0) {
    return {
      status: 404,
      body: { success: false, message: 'Không tìm thấy lịch học cần sửa hoặc không có quyền thao tác' },
    };
  }

  const [rows] = await db.query('SELECT * FROM student_schedules WHERE id = ? AND mssv = ?', [id, mssv]);
  return {
    status: 200,
    body: {
      success: true,
      message: 'Cập nhật lịch học thành công!',
      data: formatCustomSchedule(rows[0]),
    },
  };
}

async function deleteCustomSchedule(mssv, id) {
  if (!id) {
    return { status: 400, body: { success: false, message: 'Thiếu ID lịch học cần xóa' } };
  }

  let query = 'DELETE FROM student_schedules WHERE id = ?';
  const params = [id];
  if (mssv && mssv !== 'guest') {
    query += ' AND (mssv = ? OR mssv = \'guest\')';
    params.push(mssv);
  } else {
    query += ' AND mssv = \'guest\'';
  }

  const [result] = await db.query(query, params);
  if (result.affectedRows === 0) {
    return {
      status: 404,
      body: { success: false, message: 'Không tìm thấy lịch học cần xóa hoặc không có quyền' },
    };
  }
  return { status: 200, body: { success: true, message: 'Đã xóa lịch học thành công!' } };
}

module.exports = {
  getProfile,
  updateProfile,
  createCustomSchedule,
  updateCustomSchedule,
  deleteCustomSchedule,
};
