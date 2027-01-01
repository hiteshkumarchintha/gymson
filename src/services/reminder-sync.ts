import type { SQLiteDatabase } from 'expo-sqlite';

import { getFoodLog } from '@/db/log-repository';
import { getTargets } from '@/db/profile-repository';
import { getSetting } from '@/db/settings-repository';
import { getWaterTotal } from '@/db/water-repository';
import { toDayKey } from '@/domain/dates';
import { sumNutrients } from '@/domain/nutrition';
import { planReminders, readReminderSettings } from '@/domain/reminders';
import { formatNumber } from '@/lib/format';
import { scheduleReminders } from '@/services/notifications';

let lastPlan: string | null = null;
let queue: Promise<void> = Promise.resolve();

/**
 * Replans reminders from the saved settings and today's log. Does nothing when the plan is unchanged.
 * Rejects when scheduling fails; a failure does not block later calls.
 */
export function syncReminders(db: SQLiteDatabase, { force = false } = {}): Promise<void> {
  const result = queue.then(() => sync(db, force));
  queue = result.catch(() => {});
  return result;
}

async function sync(db: SQLiteDatabase, force: boolean) {
  const now = new Date();
  const today = toDayKey(now);
  const [saved, entries, targets, water] = await Promise.all([
    getSetting(db, 'reminders'),
    getFoodLog(db, today),
    getTargets(db, today),
    getWaterTotal(db, today),
  ]);
  const { kcal, protein } = sumNutrients(entries).totals;
  const summary = entries.length
    ? `${formatNumber(kcal)} of ${formatNumber(targets?.kcal ?? null)} kcal · ${formatNumber(protein)} g protein · ${formatNumber(water)} ml water`
    : 'No food is logged for today.';
  const plan = planReminders(readReminderSettings(saved), { now, loggedMeals: entries.map(({ meal }) => meal), summary });
  const key = JSON.stringify(plan);
  if (key === lastPlan && !force) return;
  await scheduleReminders(plan);
  lastPlan = key;
}
