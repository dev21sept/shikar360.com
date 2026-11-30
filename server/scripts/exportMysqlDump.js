// Generates a ready-to-import MySQL .sql dump from the local SQLite data.
// No MySQL connection needed to run this — it only reads the local
// shikhar360.sqlite file and writes a plain .sql file you upload yourself
// via phpMyAdmin → your database → Import.
//
// Usage (from the server/ folder):
//   node scripts/exportMysqlDump.js
//
// Output: server/scripts/shikhar360_mysql_dump.sql

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { QueryTypes } from 'sequelize';
import mysql2 from 'mysql2';
import sequelize from '../config/database.js'; // local SQLite connection (default dialect)
import models from '../models/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const outPath = path.resolve(__dirname, 'shikhar360_mysql_dump.sql');

const mapColumnType = (attr) => {
  const key = attr.type?.key;
  switch (key) {
    case 'STRING': return `VARCHAR(${attr.type.options?.length || 255})`;
    case 'TEXT': return 'TEXT';
    case 'INTEGER': return 'INT';
    case 'BIGINT': return 'BIGINT';
    case 'FLOAT': return 'FLOAT';
    case 'DOUBLE': return 'DOUBLE';
    case 'DECIMAL': {
      const p = attr.type.options?.precision ?? 10;
      const s = attr.type.options?.scale ?? 2;
      return `DECIMAL(${p},${s})`;
    }
    case 'BOOLEAN': return 'TINYINT(1)';
    case 'DATE': return 'DATETIME';
    case 'DATEONLY': return 'DATE';
    case 'ENUM': return 'VARCHAR(255)';
    case 'JSON': return 'JSON';
    default: return 'TEXT';
  }
};

// Strip trailing "+00:00" style offsets SQLite adds to date strings, so MySQL accepts them.
const normalizeValue = (value, key) => {
  if (value === null || value === undefined) return null;
  if ((key === 'DATE' || key === 'DATEONLY') && typeof value === 'string') {
    return value.replace(/\s*[+-]\d{2}:?\d{2}$/, '');
  }
  return value;
};

const sqlEscape = (value) => (value === null ? 'NULL' : mysql2.escape(value));

async function run() {
  await sequelize.authenticate();
  console.log('✓ Connected to local shikhar360.sqlite');

  const modelList = Object.values(models).filter((m) => m && typeof m.getTableName === 'function');
  const lines = [
    '-- Shikhar360 MySQL import dump',
    `-- Generated ${new Date().toISOString()}`,
    'SET FOREIGN_KEY_CHECKS = 0;',
    'SET NAMES utf8mb4;',
    ''
  ];

  for (const model of modelList) {
    const tableName = model.getTableName();
    const attrs = model.rawAttributes;

    const colDefs = Object.entries(attrs).map(([name, attr]) => {
      const colName = attr.field || name;
      let def = `\`${colName}\` ${mapColumnType(attr)}`;
      if (attr.primaryKey) def += ' NOT NULL';
      else if (attr.allowNull === false) def += ' NOT NULL';
      if (attr.autoIncrement) def += ' AUTO_INCREMENT';
      return def;
    });
    const pk = Object.entries(attrs).find(([, a]) => a.primaryKey);
    const pkClause = pk ? `, PRIMARY KEY (\`${pk[1].field || pk[0]}\`)` : '';

    lines.push(`DROP TABLE IF EXISTS \`${tableName}\`;`);
    lines.push(`CREATE TABLE \`${tableName}\` (${colDefs.join(', ')}${pkClause}) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`);
    lines.push('');

    let rows;
    try {
      rows = await sequelize.query(`SELECT * FROM \`${tableName}\`;`, { type: QueryTypes.SELECT });
    } catch {
      console.log(`  (skip rows) ${tableName}: not found in sqlite`);
      continue;
    }

    if (rows.length) {
      const colNames = Object.keys(rows[0]);
      const colTypeByName = Object.fromEntries(
        Object.entries(attrs).map(([name, attr]) => [attr.field || name, attr.type?.key])
      );
      const quotedCols = colNames.map((c) => `\`${c}\``).join(',');

      const batchSize = 200;
      for (let i = 0; i < rows.length; i += batchSize) {
        const batch = rows.slice(i, i + batchSize);
        const valueRows = batch.map((row) => {
          const vals = colNames.map((c) => sqlEscape(normalizeValue(row[c], colTypeByName[c])));
          return `(${vals.join(',')})`;
        });
        lines.push(`INSERT INTO \`${tableName}\` (${quotedCols}) VALUES`);
        lines.push(valueRows.join(',\n') + ';');
        lines.push('');
      }
      console.log(`  ✅ ${tableName}: ${rows.length} row(s) written`);
    } else {
      console.log(`  (empty) ${tableName}`);
    }
  }

  lines.push('SET FOREIGN_KEY_CHECKS = 1;');
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');

  console.log(`\n🎉 Dump written to: ${outPath}`);
  console.log('   Import this file via phpMyAdmin → your database → Import tab.');
  await sequelize.close();
  process.exit(0);
}

run().catch((err) => {
  console.error('\n❌ Export failed:', err.message);
  process.exit(1);
});
