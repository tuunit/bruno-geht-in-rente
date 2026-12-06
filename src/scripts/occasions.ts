import { BIRTHDAY, EASTER_DAYS_AFTER, EASTER_DAYS_BEFORE } from '../config';

export const OCCASIONS = [
  'snow',
  'christmas',
  'presents',
  'birthday',
  'easter',
  'weekend',
  'monday',
  'newyear',
  'nikolaus',
  'halloween',
  'vatertag',
  'april',
] as const;
export type Occasion = (typeof OCCASIONS)[number];

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d).getTime();

/** Easter Sunday (anonymous Gregorian algorithm). */
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(year, Math.floor(n / 31) - 1, (n % 31) + 1);
}

/** Which occasions are on for the given (local) date. */
export function occasionsFor(date: Date): Occasion[] {
  const y = date.getFullYear();
  const today = day(y, date.getMonth() + 1, date.getDate());
  const result: Occasion[] = [];

  // snow all December, the Christmas banner only on the 24th, 25th and 26th, presents on the 24th
  if (date.getMonth() === 11) result.push('snow');
  if (today >= day(y, 12, 24) && today <= day(y, 12, 26)) result.push('christmas');
  if (today === day(y, 12, 24)) result.push('presents');

  if (date.getMonth() + 1 === BIRTHDAY.month && date.getDate() === BIRTHDAY.day) result.push('birthday');

  const easter = easterSunday(y);
  const from = new Date(easter);
  from.setDate(easter.getDate() - EASTER_DAYS_BEFORE);
  const to = new Date(easter);
  to.setDate(easter.getDate() + EASTER_DAYS_AFTER);
  if (today >= from.getTime() && today <= to.getTime()) result.push('easter');

  // Vatertag = Christi Himmelfahrt, 39 days after Easter Sunday
  const vatertag = new Date(easter);
  vatertag.setDate(easter.getDate() + 39);
  if (today === vatertag.getTime()) result.push('vatertag');

  const is = (m: number, d: number) => date.getMonth() + 1 === m && date.getDate() === d;
  if (is(12, 31) || is(1, 1)) result.push('newyear');
  if (is(12, 6)) result.push('nikolaus');
  if (is(10, 31)) result.push('halloween');
  if (is(4, 1)) result.push('april');

  const weekday = date.getDay();
  if (weekday === 5 || weekday === 6 || weekday === 0) result.push('weekend');
  if (weekday === 1) result.push('monday');

  return result;
}
