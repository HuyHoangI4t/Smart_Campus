module.exports = {
  student_schedules: `
    CREATE TABLE IF NOT EXISTS student_schedules (
      id INT AUTO_INCREMENT PRIMARY KEY,
      mssv VARCHAR(50) NOT NULL,
      ma_hp VARCHAR(50) NOT NULL DEFAULT '',
      ten_hp VARCHAR(255) NOT NULL,
      thu VARCHAR(20) NOT NULL,
      tiet VARCHAR(50) NOT NULL,
      phong VARCHAR(50) NOT NULL,
      giang_vien VARCHAR(100),
      hoc_ky VARCHAR(50) DEFAULT 'HK1 (2025-2026)',
      is_custom TINYINT(1) DEFAULT 0,
      ghi_chu VARCHAR(255) DEFAULT '',
      loai_lich VARCHAR(50) DEFAULT 'chinh_khoa',
      week_range VARCHAR(100) DEFAULT NULL,
      ngay_hoc VARCHAR(20) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_sched_users FOREIGN KEY (mssv) REFERENCES users(mssv) ON UPDATE CASCADE ON DELETE CASCADE,
      INDEX idx_sched_mssv_custom (mssv, is_custom),
      INDEX idx_sched_hocky (hoc_ky)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `,

  student_grades: `
    CREATE TABLE IF NOT EXISTS student_grades (
      id INT AUTO_INCREMENT PRIMARY KEY,
      mssv VARCHAR(50) NOT NULL,
      ma_hp VARCHAR(50) DEFAULT '',
      ten_hp VARCHAR(255) NOT NULL,
      nam_hoc VARCHAR(20) DEFAULT NULL,
      ky VARCHAR(20) DEFAULT NULL,
      diem_dbp DECIMAL(4,2) DEFAULT NULL,
      diem_qt DECIMAL(4,2) DEFAULT NULL,
      diem_thi1 DECIMAL(4,2) DEFAULT NULL,
      diem_thi2 DECIMAL(4,2) DEFAULT NULL,
      diem_thi DECIMAL(4,2) DEFAULT NULL,
      diem_1 DECIMAL(4,2) DEFAULT NULL,
      diem_2 DECIMAL(4,2) DEFAULT NULL,
      diem_hp DECIMAL(4,2) DEFAULT NULL,
      diem_chu VARCHAR(10) DEFAULT NULL,
      so_tin_chi DECIMAL(3,1) DEFAULT NULL,
      hoc_phi VARCHAR(100) DEFAULT NULL,
      hoc_ky VARCHAR(50) DEFAULT 'HK1 (2025-2026)',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_grades_users FOREIGN KEY (mssv) REFERENCES users(mssv) ON UPDATE CASCADE ON DELETE CASCADE,
      INDEX idx_grades_mssv (mssv),
      INDEX idx_grades_hocky (hoc_ky)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `,
};
