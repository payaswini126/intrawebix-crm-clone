import { createRequire } from 'node:module';
import type { DatabaseSync as DatabaseSyncT } from 'node:sqlite';

// Loaded via require so bundlers keep the `node:` prefix of this builtin.
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

let db: DatabaseSyncT | null = null;

/** Node's built-in SQLite. Lives in /tmp so it is writable on Vercel functions. SQLITE_FILE=:memory: for tests. */
export function getDb(): DatabaseSyncT {
  if (db) return db;
  db = new DatabaseSync(process.env.SQLITE_FILE || '/tmp/natter.db');
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, seeded_at TEXT NOT NULL, seq INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS contacts (
      id TEXT PRIMARY KEY, ws TEXT NOT NULL, name TEXT NOT NULL, handle TEXT NOT NULL, channel TEXT NOT NULL,
      company TEXT NOT NULL, color TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY, ws TEXT NOT NULL, contact_id TEXT NOT NULL, channel TEXT NOT NULL, status TEXT NOT NULL,
      assignee TEXT NOT NULL, unread INTEGER NOT NULL, last_at TEXT NOT NULL, first_reply_secs INTEGER);
    CREATE INDEX IF NOT EXISTS conv_ws ON conversations(ws, last_at);
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY, conv_id TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, author TEXT NOT NULL, at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS msg_conv ON messages(conv_id, at);
    CREATE TABLE IF NOT EXISTS deals (
      id TEXT PRIMARY KEY, ws TEXT NOT NULL, contact_id TEXT NOT NULL, conv_id TEXT, title TEXT NOT NULL, value INTEGER NOT NULL,
      stage TEXT NOT NULL, owner TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS deals_ws ON deals(ws);
    CREATE TABLE IF NOT EXISTS quotes (
      id TEXT PRIMARY KEY, ws TEXT NOT NULL, deal_id TEXT NOT NULL, number TEXT NOT NULL, items TEXT NOT NULL,
      vat_rate REAL NOT NULL, status TEXT NOT NULL, token TEXT NOT NULL UNIQUE, signed_name TEXT, signed_at TEXT,
      signature TEXT, invoice_no TEXT, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, ws TEXT NOT NULL, at TEXT NOT NULL, icon TEXT NOT NULL, text TEXT NOT NULL);
  `);
  return db;
}
