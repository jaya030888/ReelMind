import { DatabaseSync } from 'node:sqlite';
import * as path from 'node:path';
import * as fs from 'node:fs';

let database: DatabaseSync | null = null;

export function getDatabase(): DatabaseSync {
  if (database) return database;
  const dataDir = process.env.SUTRA_DATA_DIR
    ? path.resolve(process.env.SUTRA_DATA_DIR)
    : path.join(process.cwd(), 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'sutra.db');
  database = new DatabaseSync(dbPath);
  database.exec(`
    CREATE TABLE IF NOT EXISTS recovery_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      content TEXT NOT NULL,
      content_type TEXT NOT NULL,
      result_json TEXT NOT NULL
    )
  `);
  return database;
}

export function saveRecovery(content: string, contentType: string, result: unknown): number {
  const db = getDatabase();
  const statement = db.prepare('INSERT INTO recovery_history (created_at, content, content_type, result_json) VALUES (?, ?, ?, ?)');
  const resultSet = statement.run(new Date().toISOString(), content, contentType, JSON.stringify(result));
  return Number(resultSet.lastInsertRowid);
}

export function getRecoveryHistory(limit = 20): unknown[] {
  const db = getDatabase();
  const safeLimit = Math.min(Math.max(1, limit), 100);
  const rows = db.prepare('SELECT id, created_at, content, content_type, result_json FROM recovery_history ORDER BY id DESC LIMIT ?').all(safeLimit) as Array<{ id: number; created_at: string; content: string; content_type: string; result_json: string }>;
  return rows.map((row) => ({
    id: row.id,
    created_at: row.created_at,
    content: row.content,
    content_type: row.content_type,
    result: JSON.parse(row.result_json),
  }));
}
