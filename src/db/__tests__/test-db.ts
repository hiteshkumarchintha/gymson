import type { SQLiteDatabase } from 'expo-sqlite';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { MIGRATIONS, migrate } from '@/db/migrations';

/** Runs the real SQL on Node's SQLite, through the few expo-sqlite methods we use. */
export function openTestDb() {
  const raw = new DatabaseSync(':memory:');
  const db = {
    execAsync: async (sql: string) => raw.exec(sql),
    runAsync: async (sql: string, ...args: SQLInputValue[]) => {
      const { changes, lastInsertRowid } = raw.prepare(sql).run(...args);
      return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid) };
    },
    getFirstAsync: async (sql: string, ...args: SQLInputValue[]) => {
      const row = raw.prepare(sql).get(...args);
      return row ? { ...row } : null;
    },
    getAllAsync: async (sql: string, ...args: SQLInputValue[]) =>
      raw.prepare(sql).all(...args).map((row) => ({ ...row })),
    withTransactionAsync: async (task: () => Promise<void>) => {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  } as unknown as SQLiteDatabase;
  return { raw, db };
}

export async function openMigratedDb() {
  const opened = openTestDb();
  await migrate(opened.db);
  return opened;
}

/** A database as left by the first app version. */
export function openVersion1Db() {
  const opened = openTestDb();
  opened.raw.exec(MIGRATIONS[0]);
  opened.raw.exec('PRAGMA user_version = 1');
  return opened;
}
