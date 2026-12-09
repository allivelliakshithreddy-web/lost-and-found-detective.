import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let dbInstance = null;

export function getDb() {
  if (!dbInstance) {
    const dbDir = path.dirname(env.dbPath);
    fs.mkdirSync(dbDir, { recursive: true });
    dbInstance = new DatabaseSync(env.dbPath);
    dbInstance.exec('PRAGMA journal_mode = WAL;');
    dbInstance.exec('PRAGMA foreign_keys = ON;');
  }
  return dbInstance;
}

export function initDatabase() {
  const db = getDb();
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schemaSql);

  // Initialize default configurable matching weights if not already stored
  const existingWeights = db.prepare('SELECT value FROM system_config WHERE key = ?').get('matching_weights');
  if (!existingWeights) {
    db.prepare('INSERT INTO system_config (key, value) VALUES (?, ?)').run(
      'matching_weights',
      JSON.stringify(env.weights)
    );
  }

  return db;
}

export function getMatchingWeights() {
  const db = getDb();
  const row = db.prepare('SELECT value FROM system_config WHERE key = ?').get('matching_weights');
  if (!row) return env.weights;
  try {
    return JSON.parse(row.value);
  } catch {
    return env.weights;
  }
}

export function setMatchingWeights(weights) {
  const db = getDb();
  db.prepare(
    `INSERT INTO system_config (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  ).run('matching_weights', JSON.stringify(weights));
}
