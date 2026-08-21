import Database from 'better-sqlite3';
import { readFileSync, existsSync, copyFileSync } from 'fs';
import { join } from 'path';
import { seed } from './seed';

let db: Database.Database | null = null;
let isSeeded = false;

export function getDb(): Database.Database {
  if (!db) {
    let dbPath = join(process.cwd(), 'recovery.db');
    const isVercel = process.env.VERCEL === '1' || !!process.env.VERCEL_ENV;

    if (isVercel) {
      dbPath = join('/tmp', 'recovery.db');
      if (!existsSync(dbPath)) {
        const rootDb = join(process.cwd(), 'recovery.db');
        if (existsSync(rootDb)) {
          copyFileSync(rootDb, dbPath);
        }
      }
    }

    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');

    const schemaPath = join(process.cwd(), 'lib', 'db', 'schema.sql');
    if (existsSync(schemaPath)) {
      const schema = readFileSync(schemaPath, 'utf-8');
      db.exec(schema);
    }

    // Auto-seed on Vercel or empty database
    if (!isSeeded) {
      try {
        const row = db.prepare('SELECT COUNT(*) as count FROM subscribers').get() as { count: number } | undefined;
        if (!row || row.count === 0) {
          console.log('⚡ Auto-seeding empty database...');
          seed(db);
        }
        isSeeded = true;
      } catch (e) {
        console.error('Auto-seed check error:', e);
      }
    }
  }
  return db;
}

export function queryAll<T = any>(sql: string, params: any[] = []): T[] {
  try {
    return getDb().prepare(sql).all(...params) as T[];
  } catch (e) {
    console.error('Database queryAll error:', e);
    return [];
  }
}

export function queryOne<T = any>(sql: string, params: any[] = []): T | undefined {
  try {
    return getDb().prepare(sql).get(...params) as T | undefined;
  } catch (e) {
    console.error('Database queryOne error:', e);
    return undefined;
  }
}

export function run(sql: string, params: any[] = []): Database.RunResult {
  try {
    return getDb().prepare(sql).run(...params);
  } catch (e) {
    console.error('Database run error:', e);
    return { changes: 0, lastInsertRowid: 0 };
  }
}

export function insert(table: string, data: Record<string, any>): Database.RunResult {
  const keys = Object.keys(data);
  const placeholders = keys.map(() => '?').join(', ');
  const cols = keys.join(', ');
  const sql = `INSERT INTO ${table} (${cols}) VALUES (${placeholders})`;
  return run(sql, Object.values(data));
}
