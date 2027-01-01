import { useIsFocused } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { getDataVersion, subscribeToData } from '@/db/write';

/**
 * Runs a read when the screen is focused, when `query` changes and after every write.
 * Pass a memoized `query` (useCallback).
 */
export function useDbQuery<T>(query: (db: SQLiteDatabase) => Promise<T>) {
  const db = useSQLiteContext();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);
  const version = useSyncExternalStore(subscribeToData, getDataVersion, getDataVersion);

  // Not useFocusEffect: it misses the first focus when a Stack.Protected guard
  // swaps the route tree, as happens right after onboarding.
  const isFocused = useIsFocused();
  useEffect(() => {
    if (!isFocused) return;
    let active = true;
    query(db).then(
      (result) => {
        if (!active) return;
        setData(result);
        setError(null);
      },
      (cause) => active && setError(cause instanceof Error ? cause : new Error(String(cause))),
    );
    return () => {
      active = false;
    };
  }, [db, query, version, attempt, isFocused]);

  return { db, data, error, retry: () => setAttempt((value) => value + 1) };
}
