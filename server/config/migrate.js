// Additive-only schema migration.
// `sequelize.sync()` creates missing tables but never adds new columns to
// existing ones (and `alter: true` is unsafe on SQLite — see server/index.js).
// This helper compares each model with its live table and ADDs any missing
// columns. It never drops or modifies existing columns, so data is preserved.
export async function addMissingColumns(sequelize) {
  const qi = sequelize.getQueryInterface();
  const added = [];

  for (const model of Object.values(sequelize.models)) {
    const tableName = model.getTableName();
    let existing;
    try {
      existing = await qi.describeTable(tableName);
    } catch {
      continue; // table doesn't exist yet; sync() will create it
    }

    for (const [attrName, attr] of Object.entries(model.rawAttributes)) {
      const column = attr.field || attrName;
      if (attr.primaryKey || existing[column]) continue;

      const def = { type: attr.type, allowNull: true };
      if (attr.defaultValue !== undefined && typeof attr.defaultValue !== 'object') {
        def.defaultValue = attr.defaultValue;
      }
      await qi.addColumn(tableName, column, def);
      added.push(`${tableName}.${column}`);
    }
  }

  if (added.length) {
    console.log(`🧩 Added missing columns: ${added.join(', ')}`);
  }
  return added;
}
