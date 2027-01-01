import { useSQLiteContext } from 'expo-sqlite';
import { createContext, use, useEffect, useState, useSyncExternalStore, type PropsWithChildren } from 'react';

import { getProfile, type Profile } from '@/db/profile-repository';
import { getDataVersion, subscribeToData } from '@/db/write';

/** null until onboarding is finished. */
const ProfileContext = createContext<Profile | null>(null);

/** Keeps the profile current: it reloads after every write, including a restored backup. */
export function ProfileProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const version = useSyncExternalStore(subscribeToData, getDataVersion, getDataVersion);
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    getProfile(db).then(setProfile, setError);
  }, [db, version]);

  // Show the error screen. Falling through to onboarding could overwrite a real profile.
  if (error) throw error;
  if (profile === undefined) return null;
  return <ProfileContext value={profile}>{children}</ProfileContext>;
}

export const useProfile = () => use(ProfileContext);
