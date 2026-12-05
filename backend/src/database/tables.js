const TABLE_DEFINITIONS = require('./schema');
const {
  migrateLegacySchema,
  safeAddColumn,
  safeAddIndex,
  safeDropIndex,
  safeAddForeignKey,
} = require('./migrations/legacySchema');

async function createAllTables(connection) {
  for (const createTableSql of Object.values(TABLE_DEFINITIONS)) {
    await connection.query(createTableSql);
  }
  await migrateLegacySchema(connection);
}

module.exports = {
  TABLE_DEFINITIONS,
  createAllTables,
  safeAddColumn,
  safeAddIndex,
  safeDropIndex,
  safeAddForeignKey,
};
