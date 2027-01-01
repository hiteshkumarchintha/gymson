import type { SQLiteDatabase } from 'expo-sqlite';

let version = 0;
const listeners = new Set<() => void>();

export const getDataVersion = () => version;
export function subscribeToData(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Every change to the database goes through here. It runs in a transaction, and changes
 * run one at a time: expo-sqlite shares one connection, so overlapping transactions would
 * fail or roll back each other's work. Screens reload once the change is committed.
 * Do not call it from inside `task`.
 */
export function write<T>(db: SQLiteDatabase, task: () => Promise<T>): Promise<T> {
  const run = async () => {
    let result!: T;
    await db.withTransactionAsync(async () => {
      result = await task();
    });
    version++;
    listeners.forEach((listener) => listener());
    return result;
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}
