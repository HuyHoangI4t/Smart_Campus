const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {
  TABLE_DEFINITIONS,
  safeAddColumn,
  safeAddIndex,
  safeDropIndex,
} = require('../../backend/src/database/tables');

function createConnection({
  columns = [],
  indexes = {},
  failOnAlter = false,
} = {}) {
  const statements = [];
  return {
    statements,
    async query(sql, params = []) {
      statements.push({ sql, params });
      if (sql.includes('INFORMATION_SCHEMA.COLUMNS')) {
        return [columns.includes(params[1]) ? [{ present: 1 }] : [], []];
      }
      if (sql.includes('INFORMATION_SCHEMA.STATISTICS')) {
        return [indexes[params[1]] || [], []];
      }
      if (sql.startsWith('ALTER TABLE') && failOnAlter) {
        throw new Error('simulated migration failure');
      }
      return [{ affectedRows: 0 }, []];
    },
  };
}

async function run() {
  const tableNames = Object.keys(TABLE_DEFINITIONS).sort();
  assert.strictEqual(tableNames.length, 13);
  assert(tableNames.includes('campus_knowledge'));
  const fullSchema = fs.readFileSync(
    path.resolve(__dirname, '../../backend/src/database/schema_full.sql'),
    'utf8'
  );
  const sqlTableNames = [...fullSchema.matchAll(/CREATE TABLE IF NOT EXISTS `?([A-Za-z_]+)`?/g)]
    .map((match) => match[1])
    .sort();
  assert.deepStrictEqual(sqlTableNames, tableNames);

  const existingColumnConnection = createConnection({ columns: ['email'] });
  const addedExistingColumn = await safeAddColumn(
    existingColumnConnection,
    'users',
    'email',
    'VARCHAR(255) NULL'
  );
  assert.strictEqual(addedExistingColumn, false);
  assert.strictEqual(
    existingColumnConnection.statements.some(({ sql }) => sql.startsWith('ALTER TABLE')),
    false
  );

  const missingColumnConnection = createConnection();
  const addedColumn = await safeAddColumn(
    missingColumnConnection,
    'users',
    'email',
    'VARCHAR(255) NULL'
  );
  assert.strictEqual(addedColumn, true);
  assert(
    missingColumnConnection.statements.some(({ sql }) => sql.includes('ADD COLUMN `email`'))
  );

  const existingIndexConnection = createConnection({
    indexes: {
      uq_users_email: [{ COLUMN_NAME: 'email', SEQ_IN_INDEX: 1, NON_UNIQUE: 0 }],
    },
  });
  const addedExistingIndex = await safeAddIndex(
    existingIndexConnection,
    'users',
    ['email'],
    'uq_users_email',
    true
  );
  assert.strictEqual(addedExistingIndex, false);

  const mismatchedIndexConnection = createConnection({
    indexes: {
      uq_users_email: [{ COLUMN_NAME: 'email', SEQ_IN_INDEX: 1, NON_UNIQUE: 1 }],
    },
  });
  await assert.rejects(
    () => safeAddIndex(
      mismatchedIndexConnection,
      'users',
      ['email'],
      'uq_users_email',
      true
    ),
    /different definition/
  );

  const newIndexConnection = createConnection();
  const addedIndex = await safeAddIndex(
    newIndexConnection,
    'student_schedules',
    ['mssv', 'is_custom'],
    'idx_sched_mssv_custom'
  );
  assert.strictEqual(addedIndex, true);
  assert(
    newIndexConnection.statements.some(({ sql }) =>
      sql.includes('INDEX `idx_sched_mssv_custom` (`mssv`, `is_custom`)')
    )
  );

  const dropIndexConnection = createConnection({
    indexes: {
      idx_sched_mssv: [{ COLUMN_NAME: 'mssv', SEQ_IN_INDEX: 1, NON_UNIQUE: 1 }],
    },
  });
  const droppedIndex = await safeDropIndex(dropIndexConnection, 'student_schedules', 'idx_sched_mssv');
  assert.strictEqual(droppedIndex, true);
  assert(
    dropIndexConnection.statements.some(({ sql }) => sql.includes('DROP INDEX `idx_sched_mssv`'))
  );

  const failingConnection = createConnection({ failOnAlter: true });
  await assert.rejects(
    () => safeAddColumn(failingConnection, 'users', 'email', 'VARCHAR(255) NULL'),
    /simulated migration failure/
  );

  console.log('✅ Database schema migration helper tests passed.');
}

run().catch((error) => {
  console.error('❌ Database schema migration helper test failed:', error);
  process.exitCode = 1;
});
