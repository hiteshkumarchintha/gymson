import { useSQLiteContext } from 'expo-sqlite';
import { createContext, use, useEffect, useState, useSyncExternalStore, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';

import { getSetting, setSettings } from '@/db/settings-repository';
import { getDataVersion, subscribeToData } from '@/db/write';
import { palettes, type Colors } from '@/theme/tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

type ThemeValue = {
  scheme: 'light' | 'dark';
  colors: Colors;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => Promise<void>;
};

const ThemeContext = createContext<ThemeValue | null>(null);

export function AppThemeProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const system = useColorScheme();
  // Restoring a backup can change the saved theme, so it is read again after writes.
  const version = useSyncExternalStore(subscribeToData, getDataVersion, getDataVersion);
  const [preference, setPreferenceState] = useState<ThemePreference | null>(null);

  useEffect(() => {
    getSetting(db, 'theme').then(
      (saved) => setPreferenceState(saved === 'light' || saved === 'dark' ? saved : 'system'),
      () => setPreferenceState((current) => current ?? 'system'),
    );
  }, [db, version]);

  // Wait for the saved choice so the app never flashes the wrong theme.
  if (!preference) return null;

  const scheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  const setPreference = async (next: ThemePreference) => {
    await setSettings(db, { theme: next });
    setPreferenceState(next);
  };

  return (
    <ThemeContext value={{ scheme, colors: palettes[scheme], preference, setPreference }}>
      {children}
    </ThemeContext>
  );
}

export function useTheme() {
  const value = use(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside AppThemeProvider');
  return value;
}
