// One-time migration: copies all data from the local SQLite file into a MySQL
// database, using the app's real Sequelize models to build the MySQL schema
// (so ENUM/JSON/column types come out correct — no manual SQL dump needed).
//
// Usage:
//   1. In server/.env set: DB_DIALECT=mysql, DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASS
//      (these are the credentials from your Hostinger MySQL database).
//   2. From the server/ folder run:  node scripts/migrateSqliteToMysql.js
//   3. Optional: SQLITE_SOURCE=/path/to/shikhar360.sqlite if the file isn't
//      at the default server/shikhar360.sqlite location.
//
// Safe to re-run: existing rows in the target MySQL tables are cleared before
// each table's data is re-inserted, so running it twice won't duplicate rows.

import dotenv from 'dotenv';
dotenv.config();

if (!process.env.DB_DIALECT) process.env.DB_DIALECT = 'mysql';
if (process.env.DB_DIALECT !== 'mysql') {
  console.error('❌ Set DB_DIALECT=mysql in server/.env before running this script.');
  process.exit(1);
}
for (const key of ['DB_HOST', 'DB_NAME', 'DB_USER']) {
  if (!process.env[key]) {
    console.error(`❌ Missing ${key} in server/.env — set your Hostinger MySQL credentials first.`);
    process.exit(1);
  }
}

import path from 'path';
import { fileURLToPath } from 'url';
import { Sequelize, QueryTypes } from 'sequelize';
import sequelize from '../config/database.js'; // MySQL connection (DB_DIALECT=mysql above)
import models from '../models/index.js'; // registers all model definitions on `sequelize`

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sourcePath = process.env.SQLITE_SOURCE || path.resolve(__dirname, '../shikhar360.sqlite');

const sqliteDb = new Sequelize({ dialect: 'sqlite', storage: sourcePath, logging: false });

// SQLite stores dates like "2026-01-15 10:23:45.123 +00:00"; strip the
// trailing offset so MySQL's DATE/DATETIME columns accept it.
const normalizeValue = (value, columnType) => {
  if (value === null || value === undefined) return value;
  const t = String(columnType || '').toUpperCase();
  if ((t.includes('DATE') || t.includes('TIME')) && typeof value === 'string') {
    return value.replace(/\s*[+-]\d{2}:?\d{2}$/, '');
  }
  return value;
};

async function run() {
  console.log(`Source (SQLite): ${sourcePath}`);
  console.log(`Target (MySQL):  ${process.env.DB_USER}@${process.env.DB_HOST}/${process.env.DB_NAME}`);

  await sqliteDb.authenticate();
  console.log('✓ Connected to source SQLite file');

  await sequelize.authenticate();
  console.log('✓ Connected to target MySQL database');

  console.log('\nCreating tables in MySQL from the app models...');
  await sequelize.sync();
  console.log('✓ Schema ready');

  await sequelize.query('SET FOREIGN_KEY_CHECKS = 0;');

  const modelList = Object.values(models).filter((m) => m && typeof m.getTableName === 'function');

  for (const model of modelList) {
    const tableName = model.getTableName();
    let rows;
    try {
      rows = await sqliteDb.query(`SELECT * FROM \`${tableName}\`;`, { type: QueryTypes.SELECT });
    } catch {
      console.log(`  (skip) ${tableName}: table not found in source SQLite`);
      continue;
    }

    if (!rows.length) {
      console.log(`  (empty) ${tableName}`);
      continue;
    }

    const columnTypes = await sqliteDb.getQueryInterface().describeTable(tableName);
    const colNames = Object.keys(rows[0]);
    const quotedCols = colNames.map((c) => `\`${c}\``).join(',');

    await sequelize.query(`DELETE FROM \`${tableName}\`;`);

    const batchSize = 200;
    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);
      const placeholders = batch.map(() => `(${colNames.map(() => '?').join(',')})`).join(',');
      const values = batch.flatMap((row) => colNames.map((c) => normalizeValue(row[c], columnTypes[c]?.type)));
      await sequelize.query(
        `INSERT INTO \`${tableName}\` (${quotedCols}) VALUES ${placeholders};`,
        { replacements: values }
      );
    }
    console.log(`  ✅ ${tableName}: ${rows.length} row(s) migrated`);
  }

  await sequelize.query('SET FOREIGN_KEY_CHECKS = 1;');

  console.log('\n🎉 Migration complete. Your MySQL database now mirrors the SQLite data.');
  await sqliteDb.close();
  await sequelize.close();
  process.exit(0);
}

run().catch((err) => {
  console.error('\n❌ Migration failed:', err.message);
  process.exit(1);
});
