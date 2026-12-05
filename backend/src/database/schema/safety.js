module.exports = {
  feedback: `
    CREATE TABLE IF NOT EXISTS feedback (
      id INT AUTO_INCREMENT PRIMARY KEY,
      mssv VARCHAR(50),
      title VARCHAR(255) NOT NULL,
      content TEXT NOT NULL,
      category VARCHAR(50) DEFAULT 'facility',
      rating INT DEFAULT 5,
      status VARCHAR(50) NOT NULL DEFAULT 'Chờ tiếp nhận',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_feedback_users FOREIGN KEY (mssv) REFERENCES users(mssv) ON UPDATE CASCADE ON DELETE CASCADE,
      INDEX idx_feedback_mssv (mssv),
      INDEX idx_feedback_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `,

  sos_alerts: `
    CREATE TABLE IF NOT EXISTS sos_alerts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      mssv VARCHAR(50),
      location VARCHAR(255),
      latitude DECIMAL(10, 8) DEFAULT NULL,
      longitude DECIMAL(11, 8) DEFAULT NULL,
      message TEXT,
      incident_type VARCHAR(100) DEFAULT 'Khẩn cấp',
      status VARCHAR(50) NOT NULL DEFAULT 'Chờ xử lý',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_sos_mssv (mssv),
      INDEX idx_sos_status (status),
      INDEX idx_sos_created_at (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `,
};
