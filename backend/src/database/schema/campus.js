module.exports = {
  map_locations: `
    CREATE TABLE IF NOT EXISTS map_locations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      category VARCHAR(100) NULL,
      building VARCHAR(100) NULL,
      floor VARCHAR(100) NULL,
      description TEXT NULL,
      lat DECIMAL(10,8) NULL,
      lng DECIMAL(11,8) NULL,
      icon VARCHAR(50) NULL,
      x INT NULL DEFAULT 50,
      y INT NULL DEFAULT 50,
      type VARCHAR(50) DEFAULT 'academic',
      color VARCHAR(50) NULL DEFAULT '#6366F1',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_map_category (category)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `,

  campus_paths: `
    CREATE TABLE IF NOT EXISTS campus_paths (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      path_type VARCHAR(50) DEFAULT 'walkway',
      coordinates JSON NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `,
};
