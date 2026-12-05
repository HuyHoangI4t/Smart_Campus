module.exports = {
  news_cache: `
    CREATE TABLE IF NOT EXISTS news_cache (
      id INT AUTO_INCREMENT PRIMARY KEY,
      guid VARCHAR(255) UNIQUE,
      type VARCHAR(50) NOT NULL,
      title VARCHAR(500) NOT NULL,
      summary TEXT,
      content LONGTEXT,
      link VARCHAR(500),
      pub_date VARCHAR(100),
      raw_date VARCHAR(100),
      author VARCHAR(255),
      category VARCHAR(255),
      image_url VARCHAR(500),
      badge VARCHAR(100),
      badge_color VARCHAR(50),
      source_name VARCHAR(255),
      attachments JSON,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_news_type (type)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `,

  notifications: `
    CREATE TABLE IF NOT EXISTS notifications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      content TEXT NOT NULL,
      type VARCHAR(50) DEFAULT 'info',
      sender VARCHAR(100) DEFAULT 'Phòng Đào Tạo',
      date VARCHAR(50),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_notif_type (type),
      INDEX idx_notif_created_at (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `,
};
