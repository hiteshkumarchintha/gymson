import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { subscribeToData } from '@/db/write';
import { registerBackgroundUpdates } from '@/services/background-updates';
import { updateFoundationIfDue } from '@/services/dataset-updates';
import { setUpFoods } from '@/services/food-setup';
import { syncReminders } from '@/services/reminder-sync';

const SYNC_DELAY_MS = 1000;

/** Work that runs behind the first screen: food setup, due updates and reminders. */
export function useStartup() {
  const db = useSQLiteContext();
  useEffect(() => {
    setUpFoods(db).then(() => updateFoundationIfDue(db)).catch(console.warn);
    registerBackgroundUpdates().catch(console.warn);
    syncReminders(db, { force: true }).catch(console.warn);

    // Waits briefly, so several quick changes replan reminders once.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribeToData(() => {
      clearTimeout(timer);
      timer = setTimeout(() => syncReminders(db).catch(console.warn), SYNC_DELAY_MS);
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      // Replans after midnight or a time zone change, and catches up on a missed update.
      syncReminders(db, { force: true }).catch(console.warn);
      updateFoundationIfDue(db).catch(console.warn);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
      appState.remove();
    };
  }, [db]);
}
