import { useState } from 'react';

import { UserError } from '@/domain/user-error';

/**
 * Runs a write or request from a button: blocks double taps and turns a failure into a
 * message to show: a UserError keeps its text, anything else gets `fallback`.
 */
export function useAction(fallback = 'That did not work. Please try again.') {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof UserError ? cause.message : fallback);
      console.warn(cause);
    } finally {
      setBusy(false);
    }
  };
  return { run, busy, error, clearError: () => setError(null) };
}
