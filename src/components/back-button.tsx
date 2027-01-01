import { router, type Href } from 'expo-router';

import { Button } from '@/components/button';

/** Returns to the previous screen, or to `fallback` when the screen was opened directly. */
export function goBack(fallback: Href = '/') {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

export function BackButton({ fallback }: { fallback?: Href }) {
  return <Button label="Back" icon="arrow-back" iconOnly background="card" color="text" onPress={() => goBack(fallback)} />;
}
