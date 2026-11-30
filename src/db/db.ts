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

// Göç: mesaja eklenen fotoğrafın yerel yolu (Qwen3.5 görüntü desteği). Sütun varsa hata yutulur.
try {
  db.execSync('ALTER TABLE messages ADD COLUMN image TEXT');
} catch {}
// Göç: kaynaklı cevabın kaynak listesi (JSON: [{n,title,archiveId,path,archive}])
try {
  db.execSync('ALTER TABLE messages ADD COLUMN sources TEXT');
} catch {}

export function getSetting(key: string): string | null {
  const row = db.getFirstSync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row ? row.value : null;
}

export function setSetting(key: string, value: string | null) {
  if (value === null) db.runSync('DELETE FROM settings WHERE key = ?', key);
  else db.runSync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
}

export type StoredMessage = {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  created_at: number;
  image: string | null;
  sources: string | null;
};

export function loadMessages(limit = 200): StoredMessage[] {
  return db
    .getAllSync<StoredMessage>('SELECT * FROM messages ORDER BY id DESC LIMIT ?', limit)
    .reverse();
}

export function addMessage(
  role: 'user' | 'assistant',
  content: string,
  image?: string | null,
  sources?: unknown[] | null,
): number {
  return db.runSync(
    'INSERT INTO messages (role, content, created_at, image, sources) VALUES (?, ?, ?, ?, ?)',
    role,
    content,
    Date.now(),
    image ?? null,
    sources && sources.length ? JSON.stringify(sources) : null,
  ).lastInsertRowId;
}

export function clearMessages() {
  db.runSync('DELETE FROM messages');
}
