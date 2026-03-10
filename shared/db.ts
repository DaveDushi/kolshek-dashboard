// Read-only database connection for KolShek templates.
// Opens the CLI's SQLite database in read-only mode so dashboards/bots
// can query data while the CLI continues to write.

import { Database } from "bun:sqlite";
import { join } from "path";
import envPaths from "env-paths";

const paths = envPaths("kolshek");

let _db: Database | null = null;

export function getDb(): Database {
  if (_db) return _db;

  const dbPath = join(paths.data, "kolshek.db");
  const db = new Database(dbPath, { readonly: true });

  db.run("PRAGMA foreign_keys = ON");
  db.run("PRAGMA busy_timeout = 5000");

  _db = db;
  return db;
}

export function closeDb(): void {
  if (_db) {
    _db.close();
    _db = null;
  }
}
