import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
// Knex's SQLite dialect (query compiler, schema builder) with its driver swapped out. No types ship for this path.
// @ts-expect-error untyped internal module
import ClientBetterSQLite3 from 'knex/lib/dialects/better-sqlite3/index.js';

interface QueryObject {
  sql: string;
  bindings?: unknown[];
  response?: unknown;
  context?: { lastID: number | bigint; changes: number | bigint };
}

/**
 * Knex client on Node's built-in `node:sqlite` (no native addon, so it works inside the one-file app).
 * Same SQL dialect as better-sqlite3, whose client this extends; only opening and running statements differ.
 * Use with `useNullAsDefault: true`. `connection.filename`: a path or `:memory:`.
 */
export class NodeSqliteClient extends (ClientBetterSQLite3 as new (config: unknown) => object) {
  _driver(): typeof DatabaseSync {
    return DatabaseSync;
  }

  async acquireRawConnection(): Promise<DatabaseSync> {
    const filename = (this as unknown as { connectionSettings: { filename: string } }).connectionSettings.filename;
    const db = new DatabaseSync(filename);
    db.exec('PRAGMA foreign_keys = ON');
    // Crash-safe and lets reads run during writes.
    if (filename !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
    // With WAL still safe against corruption; a power cut can lose only the last moment's writes. Fewer disk syncs.
    db.exec('PRAGMA synchronous = NORMAL');
    return db;
  }

  async destroyRawConnection(db: DatabaseSync): Promise<void> {
    if (db.isOpen) db.close();
  }

  async _query(db: DatabaseSync, obj: QueryObject): Promise<QueryObject> {
    if (!obj.sql) throw new Error('The query is empty');
    const statement = db.prepare(obj.sql);
    const bindings = (obj.bindings ?? []).map(toSqlite);
    // Statements that return rows (SELECT, PRAGMA, … RETURNING) have result columns.
    if (statement.columns().length > 0) {
      obj.response = statement.all(...bindings);
      return obj;
    }
    const result = statement.run(...bindings);
    obj.response = result;
    obj.context = { lastID: result.lastInsertRowid, changes: result.changes };
    return obj;
  }
}

Object.assign(NodeSqliteClient.prototype, { driverName: 'node:sqlite' });

function toSqlite(value: unknown): SQLInputValue {
  if (value instanceof Date) return value.valueOf();
  if (typeof value === 'boolean') return Number(value);
  if (value === undefined) return null;
  return value as SQLInputValue;
}
