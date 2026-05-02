import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.resolve(__dirname, "../../focusflow.db");

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL DEFAULT 1,
    text TEXT NOT NULL,
    tag TEXT NOT NULL CHECK(tag IN ('Study', 'Business', 'Personal')),
    completed INTEGER NOT NULL DEFAULT 0,
    week_day TEXT,
    due_date TEXT,
    priority TEXT NOT NULL DEFAULT 'Medium',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL DEFAULT 1,
    label TEXT NOT NULL,
    amount REAL NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS ideas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL DEFAULT 1,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL DEFAULT 1,
    title TEXT NOT NULL,
    target REAL NOT NULL,
    current REAL NOT NULL DEFAULT 0,
    unit TEXT NOT NULL DEFAULT '',
    deadline TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS habits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL DEFAULT 1,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS habit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    habit_id INTEGER NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    UNIQUE(habit_id, date)
  );

  CREATE TABLE IF NOT EXISTS kanban_cards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL DEFAULT 1,
    title TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    column TEXT NOT NULL DEFAULT 'Idea',
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS badges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    badge_key TEXT NOT NULL,
    unlocked_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, badge_key)
  );

  CREATE TABLE IF NOT EXISTS journal (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    entry TEXT NOT NULL DEFAULT '',
    mood TEXT NOT NULL DEFAULT '😊',
    UNIQUE(user_id, date)
  );
`);

const migrations = [
  `ALTER TABLE tasks ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE tasks ADD COLUMN week_day TEXT`,
  `ALTER TABLE tasks ADD COLUMN due_date TEXT`,
  `ALTER TABLE tasks ADD COLUMN priority TEXT NOT NULL DEFAULT 'Medium'`,
  `ALTER TABLE expenses ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE ideas ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE goals ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE habits ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1`,
  `ALTER TABLE kanban_cards ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1`,
];
for (const sql of migrations) {
  try { db.exec(sql); } catch { }
}

export default db;
