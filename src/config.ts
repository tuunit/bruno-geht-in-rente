// ---------------------------------------------------------------------------
//  HIER EINSTELLEN / everything you might want to change lives in this file
// ---------------------------------------------------------------------------

/**
 * Start of the "passive Zeit" (Bruno stays at home until the pension starts). The day before is his last day at work,
 * that is the one shown on the page. ISO date with timezone offset (+01:00 = German winter time, +02:00 = summer time).
 */
export const WORK_END_DATE = '2028-11-01T00:00:00+01:00';

/** The day Bruno's pension officially starts. */
export const RETIREMENT_DATE = '2030-11-01T12:00:00+01:00';

/** Bruno's birthday (cake + present). Christmas presents show up on December 24th. */
export const BIRTHDAY = { month: 10, day: 6 };

/** Easter effect runs from this many days before Easter Sunday ... */
export const EASTER_DAYS_BEFORE = 2; // Good Friday
/** ... until this many days after it. */
export const EASTER_DAYS_AFTER = 1; // Easter Monday

/** The very serious list on the page. */
export const RETIREMENT_PLANS = [
  'Ausschlafen (mindestens bis 6:30 Uhr)',
  'In Ruhe Kaffee trinken',
  'Dem Rasen beim Wachsen zusehen',
  'Der Familie erklären, wie man es richtig macht',
  'Mittagsschlaf',
  'Nie wieder Montag!!!',
];
