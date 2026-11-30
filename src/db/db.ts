import * as SQLite from 'expo-sqlite';

// Tek veritabanı: ayarlar, sohbet geçmişi (ileride kayıtlı noktalar da buraya).
export const db = SQLite.openDatabaseSync('siginak.db');

db.execSync(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
`);

export function getSetting(key: string): string | null {
  const row = db.getFirstSync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row ? row.value : null;
}

export function setSetting(key: string, value: string | null) {
  if (value === null) db.runSync('DELETE FROM settings WHERE key = ?', key);
  else db.runSync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
}

export type StoredMessage = { id: number; role: 'user' | 'assistant'; content: string; created_at: number };

export function loadMessages(limit = 200): StoredMessage[] {
  return db
    .getAllSync<StoredMessage>('SELECT * FROM messages ORDER BY id DESC LIMIT ?', limit)
    .reverse();
}

export function addMessage(role: 'user' | 'assistant', content: string): number {
  return db.runSync('INSERT INTO messages (role, content, created_at) VALUES (?, ?, ?)', role, content, Date.now())
    .lastInsertRowId;
}

export function clearMessages() {
  db.runSync('DELETE FROM messages');
}
