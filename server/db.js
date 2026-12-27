import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { BCRYPT_ROUNDS, config } from './config.js';
import { createPgCompatDb } from './pgAdapter.js';

export function openDatabase(dbPath = config.dbPath) {
  if (process.env.DATABASE_URL) {
    return createPgCompatDb(process.env.DATABASE_URL);
  }
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return db;
}

export async function migratePlaintextPasswords(db) {
  const rows = await db.prepare("SELECT id, password FROM users WHERE password NOT LIKE '$2%'").all();
  if (!rows.length) return 0;
  const update = db.prepare('UPDATE users SET password = ? WHERE id = ?');
  if (db.isPostgres) {
    for (const row of rows) {
      await update.run(bcrypt.hashSync(row.password, BCRYPT_ROUNDS), row.id);
    }
    return rows.length;
  }
  const run = db.transaction((items) => {
    for (const row of items) update.run(bcrypt.hashSync(row.password, BCRYPT_ROUNDS), row.id);
  });
  run(rows);
  return rows.length;
}
