module.exports = {
  activity_logs: `
    CREATE TABLE IF NOT EXISTS activity_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      action VARCHAR(100) NOT NULL,
      mssv VARCHAR(50) DEFAULT 'guest',
      ip_address VARCHAR(50) DEFAULT '',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_act_mssv (mssv),
      INDEX idx_act_created_at (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `,

  campus_knowledge: `
    CREATE TABLE IF NOT EXISTS campus_knowledge (
      id INT AUTO_INCREMENT PRIMARY KEY,
      category VARCHAR(100) NOT NULL,
      title VARCHAR(500) NOT NULL,
      content LONGTEXT NOT NULL,
      keywords VARCHAR(500) DEFAULT NULL,
      source_table VARCHAR(100) DEFAULT 'system',
      source_id INT DEFAULT NULL,
      embedding LONGTEXT DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_ck_cat (category)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `,
};
