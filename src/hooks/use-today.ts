import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { toDayKey, type DayKey } from '@/domain/dates';

/** Today's date. Updates when the app returns after midnight. */
export function useToday(): DayKey {
  const [today, setToday] = useState(() => toDayKey(new Date()));
  useEffect(() => {
    const refresh = () => setToday(toDayKey(new Date()));
    const timer = setInterval(refresh, 60_000);
    const subscription = AppState.addEventListener('change', refresh);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  return today;
}
