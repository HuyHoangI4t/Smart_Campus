module.exports = {
  users: `
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      mssv VARCHAR(50) UNIQUE NOT NULL,
      ho_ten VARCHAR(255) NULL,
      email VARCHAR(255) NULL,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(50) DEFAULT 'sinh_vien',
      so_dien_thoai VARCHAR(50) DEFAULT NULL,
      lop VARCHAR(100) DEFAULT 'K23',
      khoa VARCHAR(100) DEFAULT 'Công nghệ Thông tin',
      avatar LONGTEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_users_email (email),
      INDEX idx_users_role (role)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `,

  password_resets: `
    CREATE TABLE IF NOT EXISTS password_resets (
      id INT AUTO_INCREMENT PRIMARY KEY,
      mssv VARCHAR(50) NOT NULL,
      email VARCHAR(255) NOT NULL,
      otp_code VARCHAR(10) NOT NULL,
      token VARCHAR(255) NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_pwd_users FOREIGN KEY (mssv) REFERENCES users(mssv) ON UPDATE CASCADE ON DELETE CASCADE,
      INDEX idx_pwd_mssv (mssv)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `,

  registration_otps: `
    CREATE TABLE IF NOT EXISTS registration_otps (
      id INT AUTO_INCREMENT PRIMARY KEY,
      mssv VARCHAR(50) NOT NULL,
      ho_ten VARCHAR(255) NULL,
      email VARCHAR(255) NOT NULL,
      password VARCHAR(255) NOT NULL,
      otp_code VARCHAR(10) NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_reg_mssv (mssv)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `,
};
