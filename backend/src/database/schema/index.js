const schemaModules = [
  require('./identity'),
  require('./academics'),
  require('./campus'),
  require('./communications'),
  require('./safety'),
  require('./system'),
];

const tableDefinitions = {};
for (const moduleDefinitions of schemaModules) {
  for (const [tableName, definition] of Object.entries(moduleDefinitions)) {
    if (Object.prototype.hasOwnProperty.call(tableDefinitions, tableName)) {
      throw new Error(`Duplicate database schema definition: ${tableName}`);
    }
    tableDefinitions[tableName] = definition;
  }
}

if (Object.keys(tableDefinitions).length !== 13) {
  throw new Error(`Expected 13 database tables, found ${Object.keys(tableDefinitions).length}`);
}

module.exports = tableDefinitions;
