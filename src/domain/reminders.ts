export const MAIN_MEALS = ['breakfast', 'lunch', 'dinner'] as const;
type MainMeal = (typeof MAIN_MEALS)[number];

/** Times are local wall-clock "HH:MM". */
export type ReminderSettings = {
  meals: { enabled: boolean } & Record<MainMeal, string>;
  missed: { enabled: boolean; time: string };
  hydration: { enabled: boolean; from: string; to: string; everyHours: number };
  /** weekday: 1 = Sunday … 7 = Saturday, as expo-notifications expects. */
  weight: { enabled: boolean; weekday: number; time: string };
  summary: { enabled: boolean; time: string };
};

export const DEFAULT_REMINDERS: ReminderSettings = {
  meals: { enabled: false, breakfast: '09:00', lunch: '13:30', dinner: '20:30' },
  missed: { enabled: false, time: '21:30' },
  hydration: { enabled: false, from: '09:00', to: '21:00', everyHours: 3 },
  weight: { enabled: false, weekday: 2, time: '07:30' },
  summary: { enabled: false, time: '22:00' },
};

export function parseTime(text: string): { hour: number; minute: number } | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(text.trim());
  return match ? { hour: Number(match[1]), minute: Number(match[2]) } : null;
}

/** Reads saved settings, falling back to defaults for anything missing or malformed. */
export function readReminderSettings(json: string | null): ReminderSettings {
  let saved: Partial<Record<keyof ReminderSettings, unknown>> = {};
  try {
    const parsed: unknown = JSON.parse(json ?? '{}');
    if (parsed && typeof parsed === 'object') saved = parsed;
  } catch {
    // Unreadable settings mean every reminder stays off.
  }
  const merge = <T extends object>(defaults: T, value: unknown): T =>
    Object.fromEntries(
      Object.entries(defaults).map(([key, fallback]) => {
        const candidate = (value as Record<string, unknown> | undefined)?.[key];
        const valid =
          typeof candidate === typeof fallback &&
          (typeof fallback !== 'string' || parseTime(candidate as string) !== null);
        return [key, valid ? candidate : fallback];
      }),
    ) as T;
  return {
    meals: merge(DEFAULT_REMINDERS.meals, saved.meals),
    missed: merge(DEFAULT_REMINDERS.missed, saved.missed),
    hydration: merge(DEFAULT_REMINDERS.hydration, saved.hydration),
    weight: merge(DEFAULT_REMINDERS.weight, saved.weight),
    summary: merge(DEFAULT_REMINDERS.summary, saved.summary),
  };
}

export type PlannedReminder = { title: string; body: string } & (
  | { repeat: 'daily'; hour: number; minute: number }
  | { repeat: 'weekly'; weekday: number; hour: number; minute: number }
  | { repeat: 'none'; date: Date }
);

/** One-off reminders are planned this far ahead. iOS keeps at most 64 pending notifications. */
const DAYS_AHEAD = 14;

/**
 * Plans every notification from the settings and today's log. Missed-meal and summary
 * reminders depend on what was logged, so they are one-offs and get replanned after changes.
 */
export function planReminders(
  settings: ReminderSettings,
  today: { now: Date; loggedMeals: string[]; summary: string },
): PlannedReminder[] {
  const planned: PlannedReminder[] = [];
  const daily = (time: string, title: string, body: string) => {
    const at = parseTime(time);
    if (at) planned.push({ repeat: 'daily', ...at, title, body });
  };
  const oneOffs = (time: string, content: (offset: number) => { title: string; body: string } | null) => {
    const at = parseTime(time);
    if (!at) return;
    for (let offset = 0; offset < DAYS_AHEAD; offset++) {
      const { now } = today;
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, at.hour, at.minute);
      const text = content(offset);
      if (text && date > now) planned.push({ repeat: 'none', date, ...text });
    }
  };

  if (settings.meals.enabled) {
    for (const meal of MAIN_MEALS) daily(settings.meals[meal], `Log ${meal}`, 'Add what you ate while it’s fresh.');
  }
  if (settings.missed.enabled) {
    oneOffs(settings.missed.time, (offset) => {
      const missing = offset === 0 ? MAIN_MEALS.filter((meal) => !today.loggedMeals.includes(meal)) : [...MAIN_MEALS];
      if (missing.length === 0) return null;
      return {
        title: 'Anything to add?',
        body: offset === 0 ? `Not logged today: ${missing.join(', ')}.` : 'Check that today’s meals are logged.',
      };
    });
  }
  if (settings.hydration.enabled) {
    const from = parseTime(settings.hydration.from);
    const to = parseTime(settings.hydration.to);
    const step = Math.max(1, Math.round(settings.hydration.everyHours));
    if (from && to) {
      for (let hour = from.hour; hour * 60 + from.minute <= to.hour * 60 + to.minute; hour += step) {
        daily(`${hour}:${String(from.minute).padStart(2, '0')}`, 'Time for water', 'Log a glass when you have one.');
      }
    }
  }
  if (settings.weight.enabled) {
    const at = parseTime(settings.weight.time);
    if (at) {
      planned.push({
        repeat: 'weekly',
        weekday: settings.weight.weekday,
        ...at,
        title: 'Weekly weigh-in',
        body: 'Record your weight to keep the trend up to date.',
      });
    }
  }
  if (settings.summary.enabled) {
    oneOffs(settings.summary.time, (offset) => ({
      title: 'Your day in numbers',
      body: offset === 0 ? today.summary : 'Open Gymson to see today’s totals.',
    }));
  }
  return planned;
}

/** The first problem that stops the settings from being saved, or null. */
export function reminderErrors({ meals, missed, hydration, weight, summary }: ReminderSettings): string | null {
  const times = [meals.breakfast, meals.lunch, meals.dinner, missed.time, hydration.from, hydration.to, weight.time, summary.time];
  if (times.some((time) => !parseTime(time))) return 'Enter every time as HH:MM.';
  const minutes = (time: string) => {
    const { hour, minute } = parseTime(time) ?? { hour: 0, minute: 0 };
    return hour * 60 + minute;
  };
  return minutes(hydration.to) < minutes(hydration.from) ? 'Water reminders must end after they start.' : null;
}
