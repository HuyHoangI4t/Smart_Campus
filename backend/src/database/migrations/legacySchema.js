function quoteIdentifier(identifier) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(identifier)) {
    throw new Error(`Invalid SQL identifier: ${identifier}`);
  }
  return `\`${identifier}\``;
}

async function columnExists(connection, table, column) {
  const [rows] = await connection.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [table, column]
  );
  return rows.length > 0;
}

async function getIndexDefinition(connection, table, indexName) {
  const [rows] = await connection.query(
    `SELECT COLUMN_NAME, SEQ_IN_INDEX, NON_UNIQUE
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?
     ORDER BY SEQ_IN_INDEX`,
    [table, indexName]
  );
  return rows;
}

async function safeAddColumn(connection, table, col, colDef) {
  quoteIdentifier(table);
  quoteIdentifier(col);
  if (typeof colDef !== 'string' || !colDef.trim()) {
    throw new Error(`Missing SQL definition for ${table}.${col}`);
  }
  if (await columnExists(connection, table, col)) return false;
  await connection.query(
    `ALTER TABLE ${quoteIdentifier(table)} ADD COLUMN ${quoteIdentifier(col)} ${colDef}`
  );
  return true;
}

async function safeAddIndex(connection, table, columns, indexName, unique = false) {
  quoteIdentifier(table);
  quoteIdentifier(indexName);
  if (!Array.isArray(columns) && typeof columns !== 'string') {
    throw new Error(`Invalid columns for index ${indexName}`);
  }
  if (typeof unique !== 'boolean') {
    throw new Error(`Invalid uniqueness setting for index ${indexName}`);
  }
  const columnNames = (Array.isArray(columns) ? columns : columns.split(','))
    .map((column) => column.trim());
  if (columnNames.length === 0 || columnNames.some((column) => !column)) {
    throw new Error(`Invalid columns for index ${indexName}`);
  }
  const quotedColumns = columnNames.map(quoteIdentifier).join(', ');
  const [existingIndex] = await connection.query(
    `SELECT COLUMN_NAME, SEQ_IN_INDEX, NON_UNIQUE
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?
     ORDER BY SEQ_IN_INDEX`,
    [table, indexName]
  );
  if (existingIndex.length > 0) {
    const matchesColumns = existingIndex.length === columnNames.length
      && existingIndex.every((column, index) => column.COLUMN_NAME === columnNames[index]);
    const matchesUniqueness = existingIndex.every(
      (column) => Number(column.NON_UNIQUE) === (unique ? 0 : 1)
    );
    if (!matchesColumns || !matchesUniqueness) {
      throw new Error(`Index ${indexName} exists with a different definition`);
    }
    return false;
  }
  await connection.query(
    `ALTER TABLE ${quoteIdentifier(table)} ADD ${unique ? 'UNIQUE ' : ''}INDEX ${quoteIdentifier(indexName)} (${quotedColumns})`
  );
  return true;
}

async function safeDropIndex(connection, table, indexName) {
  quoteIdentifier(table);
  quoteIdentifier(indexName);
  const [rows] = await connection.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1`,
    [table, indexName]
  );
  if (rows.length === 0) return false;
  await connection.query(`ALTER TABLE ${quoteIdentifier(table)} DROP INDEX ${quoteIdentifier(indexName)}`);
  return true;
}

async function safeAddForeignKey(connection, table, fkName, fkCol, refTable, refCol, onDelete = 'CASCADE') {
  [table, fkName, fkCol, refTable, refCol].forEach(quoteIdentifier);
  const allowedDeleteActions = ['CASCADE', 'SET NULL', 'RESTRICT', 'NO ACTION'];
  if (!allowedDeleteActions.includes(onDelete)) {
    throw new Error(`Invalid ON DELETE action: ${onDelete}`);
  }

  const [constraints] = await connection.query(
    `SELECT tc.CONSTRAINT_NAME, rc.DELETE_RULE, rc.UPDATE_RULE
     FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
     JOIN INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS rc
       ON rc.CONSTRAINT_SCHEMA = tc.CONSTRAINT_SCHEMA
       AND rc.CONSTRAINT_NAME = tc.CONSTRAINT_NAME
     WHERE tc.CONSTRAINT_SCHEMA = DATABASE() AND tc.TABLE_NAME = ?
       AND tc.CONSTRAINT_NAME = ? AND tc.CONSTRAINT_TYPE = 'FOREIGN KEY' LIMIT 1`,
    [table, fkName]
  );
  if (constraints.length > 0) {
    const [columns] = await connection.query(
      `SELECT 1 FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
       WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?
         AND COLUMN_NAME = ? AND REFERENCED_TABLE_NAME = ? AND REFERENCED_COLUMN_NAME = ? LIMIT 1`,
      [table, fkName, fkCol, refTable, refCol]
    );
    if (
      columns.length > 0
      && constraints[0].DELETE_RULE === onDelete
      && constraints[0].UPDATE_RULE === 'CASCADE'
    ) {
      return false;
    }
    throw new Error(`Foreign key ${fkName} exists with a different definition`);
  }

  await connection.query(
    `ALTER TABLE ${quoteIdentifier(table)}
     ADD CONSTRAINT ${quoteIdentifier(fkName)}
     FOREIGN KEY (${quoteIdentifier(fkCol)})
     REFERENCES ${quoteIdentifier(refTable)}(${quoteIdentifier(refCol)})
     ON UPDATE CASCADE ON DELETE ${onDelete}`
  );
  return true;
}

async function ensureColumnDefinition(connection, table, column, expected) {
  const [rows] = await connection.query(
    `SELECT COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [table, column]
  );
  const current = rows[0];
  if (!current) throw new Error(`Required column ${table}.${column} does not exist`);

  const defaultMatches = expected.defaultValue === null
    ? current.COLUMN_DEFAULT === null
    : String(current.COLUMN_DEFAULT) === expected.defaultValue;
  if (
    String(current.COLUMN_TYPE).toLowerCase() === expected.columnType.toLowerCase()
    && current.IS_NULLABLE === (expected.nullable ? 'YES' : 'NO')
    && defaultMatches
  ) {
    return false;
  }

  await connection.query(
    `ALTER TABLE ${quoteIdentifier(table)} MODIFY COLUMN ${quoteIdentifier(column)} ${expected.definition}`
  );
  return true;
}

async function ensureUniqueUserEmail(connection) {
  const [duplicates] = await connection.query(
    `SELECT email FROM users
     WHERE email IS NOT NULL
     GROUP BY email HAVING COUNT(*) > 1 LIMIT 1`
  );
  if (duplicates.length > 0) {
    throw new Error(
      'Cannot create uq_users_email: duplicate non-NULL emails exist in users. Resolve them before restarting.'
    );
  }

  await safeDropIndex(connection, 'users', 'idx_users_email');
  await safeAddIndex(connection, 'users', ['email'], 'uq_users_email', true);
}

async function migrateLegacySchema(connection) {
  await safeAddColumn(connection, 'users', 'ho_ten', 'VARCHAR(255) NULL');
  await safeAddColumn(connection, 'users', 'email', 'VARCHAR(255) NULL');
  await safeAddColumn(connection, 'map_locations', 'building', 'VARCHAR(100) NULL');
  await safeAddColumn(connection, 'map_locations', 'floor', 'VARCHAR(100) NULL');
  await safeAddColumn(connection, 'map_locations', 'icon', 'VARCHAR(50) NULL');
  await safeAddColumn(connection, 'map_locations', 'x', 'INT NULL DEFAULT 50');
  await safeAddColumn(connection, 'map_locations', 'y', 'INT NULL DEFAULT 50');
  await safeAddColumn(connection, 'map_locations', 'type', "VARCHAR(50) DEFAULT 'academic'");
  await safeAddColumn(connection, 'map_locations', 'color', "VARCHAR(50) NULL DEFAULT '#6366F1'");
  await safeAddColumn(connection, 'student_schedules', 'ma_hp', "VARCHAR(50) NOT NULL DEFAULT ''");
  await safeAddColumn(connection, 'student_grades', 'ma_hp', "VARCHAR(50) DEFAULT ''");
  await safeAddColumn(connection, 'student_schedules', 'is_custom', 'TINYINT(1) DEFAULT 0');
  await safeAddColumn(connection, 'student_schedules', 'ghi_chu', "VARCHAR(255) DEFAULT ''");
  await safeAddColumn(connection, 'student_schedules', 'loai_lich', "VARCHAR(50) DEFAULT 'chinh_khoa'");
  await safeAddColumn(connection, 'student_schedules', 'week_range', 'VARCHAR(100) NULL');
  await safeAddColumn(connection, 'student_schedules', 'ngay_hoc', 'VARCHAR(20) NULL');
  await safeAddColumn(connection, 'student_grades', 'diem_qt', 'DECIMAL(4,2) DEFAULT NULL');
  await safeAddColumn(connection, 'student_grades', 'diem_thi', 'DECIMAL(4,2) DEFAULT NULL');
  await safeAddColumn(connection, 'student_grades', 'diem_hp', 'DECIMAL(4,2) DEFAULT NULL');
  await safeAddColumn(connection, 'feedback', 'category', "VARCHAR(50) DEFAULT 'facility'");
  await safeAddColumn(connection, 'feedback', 'rating', 'INT DEFAULT 5');
  await safeAddColumn(connection, 'feedback', 'status', "VARCHAR(50) NOT NULL DEFAULT 'Chờ tiếp nhận'");
  await safeAddColumn(connection, 'sos_alerts', 'latitude', 'DECIMAL(10, 8) NULL');
  await safeAddColumn(connection, 'sos_alerts', 'longitude', 'DECIMAL(11, 8) NULL');
  await safeAddColumn(connection, 'sos_alerts', 'incident_type', "VARCHAR(100) DEFAULT 'Khẩn cấp'");
  await safeAddColumn(connection, 'sos_alerts', 'status', "VARCHAR(50) NOT NULL DEFAULT 'Chờ xử lý'");
  await safeAddColumn(connection, 'registration_otps', 'ho_ten', 'VARCHAR(255) NULL');

  await connection.query("UPDATE student_schedules SET ma_hp = '' WHERE ma_hp IS NULL");
  await connection.query("UPDATE feedback SET status = 'Chờ tiếp nhận' WHERE status IS NULL");
  await connection.query("UPDATE sos_alerts SET status = 'Chờ xử lý' WHERE status IS NULL");

  await ensureColumnDefinition(connection, 'users', 'ho_ten', {
    columnType: 'varchar(255)', nullable: true, defaultValue: null,
    definition: 'VARCHAR(255) NULL DEFAULT NULL',
  });
  await ensureColumnDefinition(connection, 'users', 'so_dien_thoai', {
    columnType: 'varchar(50)', nullable: true, defaultValue: null,
    definition: 'VARCHAR(50) NULL DEFAULT NULL',
  });
  await ensureColumnDefinition(connection, 'users', 'lop', {
    columnType: 'varchar(100)', nullable: true, defaultValue: 'K23',
    definition: "VARCHAR(100) NULL DEFAULT 'K23'",
  });
  await ensureColumnDefinition(connection, 'registration_otps', 'ho_ten', {
    columnType: 'varchar(255)', nullable: true, defaultValue: null,
    definition: 'VARCHAR(255) NULL DEFAULT NULL',
  });
  await ensureColumnDefinition(connection, 'student_schedules', 'ma_hp', {
    columnType: 'varchar(50)', nullable: false, defaultValue: '',
    definition: "VARCHAR(50) NOT NULL DEFAULT ''",
  });
  await ensureColumnDefinition(connection, 'student_grades', 'diem_thi1', {
    columnType: 'decimal(4,2)', nullable: true, defaultValue: null,
    definition: 'DECIMAL(4,2) NULL DEFAULT NULL',
  });
  await ensureColumnDefinition(connection, 'student_grades', 'diem_thi2', {
    columnType: 'decimal(4,2)', nullable: true, defaultValue: null,
    definition: 'DECIMAL(4,2) NULL DEFAULT NULL',
  });
  await ensureColumnDefinition(connection, 'student_grades', 'diem_chu', {
    columnType: 'varchar(10)', nullable: true, defaultValue: null,
    definition: 'VARCHAR(10) NULL DEFAULT NULL',
  });
  await ensureColumnDefinition(connection, 'student_grades', 'so_tin_chi', {
    columnType: 'decimal(3,1)', nullable: true, defaultValue: null,
    definition: 'DECIMAL(3,1) NULL DEFAULT NULL',
  });
  await ensureColumnDefinition(connection, 'feedback', 'status', {
    columnType: 'varchar(50)', nullable: false, defaultValue: 'Chờ tiếp nhận',
    definition: "VARCHAR(50) NOT NULL DEFAULT 'Chờ tiếp nhận'",
  });
  await ensureColumnDefinition(connection, 'sos_alerts', 'status', {
    columnType: 'varchar(50)', nullable: false, defaultValue: 'Chờ xử lý',
    definition: "VARCHAR(50) NOT NULL DEFAULT 'Chờ xử lý'",
  });

  await ensureUniqueUserEmail(connection);

  await safeAddIndex(connection, 'users', ['role'], 'idx_users_role');
  await safeAddIndex(connection, 'map_locations', ['category'], 'idx_map_category');
  await safeAddIndex(connection, 'student_schedules', ['mssv', 'is_custom'], 'idx_sched_mssv_custom');
  await safeDropIndex(connection, 'student_schedules', 'idx_sched_mssv');
  await safeAddIndex(connection, 'student_schedules', ['hoc_ky'], 'idx_sched_hocky');
  await safeAddIndex(connection, 'student_grades', ['mssv'], 'idx_grades_mssv');
  await safeAddIndex(connection, 'student_grades', ['hoc_ky'], 'idx_grades_hocky');
  await safeAddIndex(connection, 'news_cache', ['type'], 'idx_news_type');
  await safeAddIndex(connection, 'feedback', ['mssv'], 'idx_feedback_mssv');
  await safeAddIndex(connection, 'feedback', ['status'], 'idx_feedback_status');
  await safeAddIndex(connection, 'sos_alerts', ['mssv'], 'idx_sos_mssv');
  await safeAddIndex(connection, 'sos_alerts', ['status'], 'idx_sos_status');
  await safeAddIndex(connection, 'sos_alerts', ['created_at'], 'idx_sos_created_at');
  await safeAddIndex(connection, 'notifications', ['type'], 'idx_notif_type');
  await safeAddIndex(connection, 'notifications', ['created_at'], 'idx_notif_created_at');
  await safeAddIndex(connection, 'password_resets', ['mssv'], 'idx_pwd_mssv');
  await safeAddIndex(connection, 'registration_otps', ['mssv'], 'idx_reg_mssv');
  await safeAddIndex(connection, 'activity_logs', ['mssv'], 'idx_act_mssv');
  await safeAddIndex(connection, 'activity_logs', ['created_at'], 'idx_act_created_at');

  await safeAddForeignKey(connection, 'student_schedules', 'fk_sched_users', 'mssv', 'users', 'mssv');
  await safeAddForeignKey(connection, 'student_grades', 'fk_grades_users', 'mssv', 'users', 'mssv');
  await safeAddForeignKey(connection, 'feedback', 'fk_feedback_users', 'mssv', 'users', 'mssv');
  await safeAddForeignKey(connection, 'password_resets', 'fk_pwd_users', 'mssv', 'users', 'mssv');
}

module.exports = {
  migrateLegacySchema,
  safeAddColumn,
  safeAddIndex,
  safeDropIndex,
  safeAddForeignKey,
};
