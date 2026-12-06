import { RETIREMENT_DATE, WORK_END_DATE } from '../config';
import { EFFECT_NAMES, activeEffects, confetti, disable, enable, setActive, type EffectName } from './effects';
import { now, startFlipClock, timeShift } from './flipclock';
import { occasionsFor } from './occasions';
import { startPeeker } from './peeker';

// Aliases so the German names work too: ?effect=weihnachten
const ALIASES: Record<string, EffectName> = {
  weihnachten: 'christmas',
  xmas: 'christmas',
  schnee: 'snow',
  geburtstag: 'birthday',
  geschenke: 'presents',
  bescherung: 'presents',
  heiligabend: 'presents',
  ostern: 'easter',
  wochenende: 'weekend',
  freitag: 'weekend',
  montag: 'monday',
  silvester: 'newyear',
  neujahr: 'newyear',
  fireworks: 'newyear',
  feuerwerk: 'newyear',
  aprilscherz: 'april',
  retired: 'rente',
  finale: 'rente',
};

function parseNames(input: string): EffectName[] {
  const names: EffectName[] = [];
  for (const raw of input.toLowerCase().split(/[\s,+]+/)) {
    const name = ALIASES[raw] ?? (raw as EffectName);
    if (EFFECT_NAMES.includes(name)) names.push(name);
    else if (raw && raw !== 'none') console.warn(`[bruno] Unbekannter Effekt "${raw}". Erlaubt: ${EFFECT_NAMES.join(', ')}`);
  }
  return names;
}

/** "2027-12-24" -> local date (plain `new Date(str)` would be UTC). */
function parseDate(input: string): Date | null {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(input.trim());
  const date = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(NaN);
  if (!isNaN(date.getTime())) return date;
  console.warn(`[bruno] Datum "${input}" nicht verstanden, bitte als JJJJ-MM-TT, z.B. 2027-10-06`);
  return null;
}

// --- clock -----------------------------------------------------------------

const target = new Date(RETIREMENT_DATE);
// one clock, two stages: first until the last day at work, then it starts over and counts the passive time until the pension
startFlipClock(document.getElementById('clock')!, [new Date(WORK_END_DATE), target], (reached) => {
  document.body.classList.toggle('is-passive', reached === 1);
  (reached === 2 ? enable : disable)('rente');
});
startPeeker(document.getElementById('peeker')!);

// --- effects: real date, unless overridden by ?effect= / ?date= -------------

const params = new URLSearchParams(location.search);
const effectParam = params.get('effect') ?? params.get('effekt');
const dateParam = params.get('date') ?? params.get('datum');

/** Show the page as it would look on that day (at the current time of day): effects and countdown. */
function applyDate(date: Date) {
  const today = new Date();
  timeShift.ms =
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() -
    new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  setActive([...occasionsFor(date), ...(now() >= target.getTime() ? (['rente'] as EffectName[]) : [])]);
}

if (effectParam !== null) setActive(parseNames(effectParam));
else applyDate((dateParam && parseDate(dateParam)) || new Date());

// --- console API -------------------------------------------------------------

const bruno = {
  /** bruno.on('christmas') or bruno.on('easter, birthday') */
  on(names: string) {
    parseNames(names).forEach(enable);
    return activeEffects();
  },
  /** bruno.off('christmas'), or bruno.off() for everything */
  off(names?: string) {
    (names ? parseNames(names) : EFFECT_NAMES).forEach(disable);
    return activeEffects();
  },
  /** bruno.date('2027-10-06') pretends it is that day */
  date(value: string) {
    const date = parseDate(value);
    if (date) applyDate(date);
    return activeEffects();
  },
  /** back to today's real effects */
  reset() {
    applyDate(new Date());
    return activeEffects();
  },
  confetti(count = 100) {
    confetti(window.innerWidth / 2, window.innerHeight * 0.6, count, 80);
  },
  active: activeEffects,
  help() {
    console.log(
      [
        'Brunos geheime Effekt-Konsole:',
        `  bruno.on('christmas')    Effekte: ${EFFECT_NAMES.join(', ')}`,
        "  bruno.off('christmas')   bruno.off() schaltet alles aus",
        "  bruno.date('2027-10-06') so tun, als wäre dieser Tag",
        '  bruno.reset()            zurück zum echten Datum',
        '  bruno.confetti()         einfach so',
        'Oder per URL: ?effect=snow,birthday  /  ?effect=none  /  ?date=2027-12-24',
      ].join('\n'),
    );
  },
};

(window as unknown as { bruno: typeof bruno }).bruno = bruno;
console.log('%cHallo Bruno-Fan! Tippe bruno.help() für Spezialeffekte.', 'color:#ff2d95;font-size:14px;font-weight:bold');
