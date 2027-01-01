/** Calendar day in the device's time zone, as YYYY-MM-DD. */
export type DayKey = string;

export const isDayKey = (value: unknown): value is DayKey =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && toDayKey(fromDayKey(value)) === value;

export function toDayKey(date: Date): DayKey {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDayKey(day: DayKey): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

export function addDays(day: DayKey, amount: number): DayKey {
  const date = fromDayKey(day);
  date.setDate(date.getDate() + amount);
  return toDayKey(date);
}

/** The seven days of the Monday–Sunday week containing `day`. */
export function weekDays(day: DayKey): DayKey[] {
  const monday = addDays(day, -((fromDayKey(day).getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function daysBetween(from: DayKey, to: DayKey): number {
  const utc = (day: DayKey) => Date.parse(`${day}T00:00:00Z`);
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

/** Every cell of a Monday-first month grid. null pads the first week. */
export function monthGrid(day: DayKey): (DayKey | null)[] {
  const first = `${day.slice(0, 7)}-01`;
  const padding = (fromDayKey(first).getDay() + 6) % 7;
  const date = fromDayKey(first);
  const count = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return [
    ...Array.from({ length: padding }, () => null),
    ...Array.from({ length: count }, (_, index) => addDays(first, index)),
  ];
}

export function addMonths(day: DayKey, amount: number): DayKey {
  const date = fromDayKey(day);
  return toDayKey(new Date(date.getFullYear(), date.getMonth() + amount, 1));
}

export function formatMonth(day: DayKey): string {
  const date = fromDayKey(day);
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** "Dec 28" */
export function formatShort(day: DayKey): string {
  const date = fromDayKey(day);
  return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

export function formatDay(day: DayKey): string {
  const date = fromDayKey(day);
  const prefix = day === toDayKey(new Date()) ? 'Today' : WEEKDAYS[date.getDay()];
  return `${prefix} · ${MONTHS[date.getMonth()]} ${date.getDate()}`;
}
