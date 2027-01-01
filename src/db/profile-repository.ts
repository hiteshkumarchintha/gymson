import type { SQLiteDatabase } from 'expo-sqlite';

import { insertWeight, latestWeight } from '@/db/weight-repository';
import { write } from '@/db/write';
import { toDayKey, type DayKey } from '@/domain/dates';
import type { BodyInputs, Targets } from '@/domain/targets';

export type Profile = BodyInputs & { targetWeightKg: number };

export function getProfile(db: SQLiteDatabase): Promise<Profile | null> {
  return db.getFirstAsync<Profile>(
    `SELECT sex, age_years AS ageYears, height_cm AS heightCm, weight_kg AS weightKg,
            target_weight_kg AS targetWeightKg, activity, objective
     FROM profile WHERE id = 1`,
  );
}

export type DatedTargets = Targets & { effectiveFrom: DayKey };

/** Targets in force on `day`. Days before the first target use the earliest one. */
export function getTargets(db: SQLiteDatabase, day: DayKey): Promise<DatedTargets | null> {
  return db.getFirstAsync<DatedTargets>(
    `SELECT effective_from AS effectiveFrom, kcal, protein, carbs, fat, fiber, water_ml AS waterMl
     FROM targets
     ORDER BY effective_from <= ? DESC,
              CASE WHEN effective_from <= ? THEN effective_from END DESC,
              effective_from ASC
     LIMIT 1`,
    day,
    day,
  );
}

async function upsertTargets(db: SQLiteDatabase, day: DayKey, targets: Targets) {
  await db.runAsync(
    `INSERT OR REPLACE INTO targets (effective_from, kcal, protein, carbs, fat, fiber, water_ml)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    day,
    targets.kcal,
    targets.protein,
    targets.carbs,
    targets.fat,
    targets.fiber,
    targets.waterMl,
  );
}

/** Applies from today on. Earlier days keep the targets they had. */
export function saveTargets(db: SQLiteDatabase, targets: Targets) {
  return write(db, () => upsertTargets(db, toDayKey(new Date()), targets));
}

/**
 * Saves the profile and, when given, new targets from today. A changed current weight
 * is also recorded as a weigh-in, so the profile and the tracker always agree.
 */
export function saveProfile(db: SQLiteDatabase, profile: Profile, targets: Targets | null) {
  const now = new Date();
  const today = toDayKey(now);
  return write(db, async () => {
    await db.runAsync(
      `INSERT OR REPLACE INTO profile
         (id, sex, age_years, height_cm, weight_kg, target_weight_kg, activity, objective)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
      profile.sex,
      profile.ageYears,
      profile.heightCm,
      profile.weightKg,
      profile.targetWeightKg,
      profile.activity,
      profile.objective,
    );
    if (targets) await upsertTargets(db, today, targets);
    if ((await latestWeight(db)) !== profile.weightKg) await insertWeight(db, today, profile.weightKg, now);
  });
}
