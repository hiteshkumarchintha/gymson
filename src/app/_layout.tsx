import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { migrate } from '@/db/migrations';
import { useStartup } from '@/features/use-startup';
import { ProfileProvider, useProfile } from '@/features/profile/profile-provider';
import { fontAssets } from '@/theme/fonts';
import { AppThemeProvider, useTheme } from '@/theme/theme-provider';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  // A font failure falls back to system fonts instead of blocking the app.
  if (!fontsLoaded && !fontError) return null;

  return (
    <SQLiteProvider databaseName="gymson.db" onInit={migrate}>
      <AppThemeProvider>
        <ProfileProvider>
          <RootNavigator />
        </ProfileProvider>
      </AppThemeProvider>
    </SQLiteProvider>
  );
}

function RootNavigator() {
  const { colors, scheme } = useTheme();
  const profile = useProfile();
  useStartup();

  useEffect(() => {
    SplashScreen.hide();
  }, []);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={profile === null}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={profile !== null}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="log-food" />
          <Stack.Screen name="edit-entry" />
          <Stack.Screen name="food/[id]" />
          <Stack.Screen name="food-form" />
          <Stack.Screen name="recipe-form" />
          <Stack.Screen name="meal-form" />
          <Stack.Screen name="water" />
          <Stack.Screen name="profile-edit" />
          <Stack.Screen name="reminders" />
          <Stack.Screen name="backup" />
          <Stack.Screen name="advanced" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
