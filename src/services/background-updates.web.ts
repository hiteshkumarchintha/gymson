/** Browsers cannot run this task, so updates are checked when the app opens. */
export async function registerBackgroundUpdates(): Promise<void> {}
export async function backgroundUpdatesAvailable(): Promise<boolean> {
  return false;
}
