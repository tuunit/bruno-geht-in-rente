const FLIP_MS = 500; // keep in sync with the flip animations in global.css

type Unit = 'days' | 'hours' | 'minutes' | 'seconds';
const LABELS: Record<Unit, string> = { days: 'Tage', hours: 'Stunden', minutes: 'Minuten', seconds: 'Sekunden' };

/** Days added on top of the real countdown (April Fools). */
export const clockOffset = { days: 0 };

/** Shifts the clock's idea of "now" when a test date is simulated (?date= / bruno.date()). */
export const timeShift = { ms: 0 };
export const now = () => Date.now() + timeShift.ms;

const timers = new WeakMap<HTMLElement, number>();

function createDigit(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'flip';
  el.innerHTML =
    '<div class="top"><span></span></div><div class="bottom"><span></span></div>' +
    '<div class="flap-top"><span></span></div><div class="flap-bottom"><span></span></div>';
  return el;
}

function setDigit(el: HTMLElement, value: string) {
  const old = el.dataset.v;
  if (old === value) return;
  el.dataset.v = value;
  const [top, bottom, flapTop, flapBottom] = Array.from(el.querySelectorAll('span'));
  window.clearTimeout(timers.get(el));

  if (old === undefined || document.hidden) {
    for (const s of [top, bottom, flapTop, flapBottom]) s.textContent = value;
    el.classList.remove('go');
    return;
  }

  // new value waits behind the old top flap; old value stays on the bottom until the new flap lands
  top.textContent = value;
  bottom.textContent = old;
  flapTop.textContent = old;
  flapBottom.textContent = value;
  el.classList.remove('go');
  void el.offsetWidth; // restart the animation
  el.classList.add('go');
  timers.set(
    el,
    window.setTimeout(() => {
      bottom.textContent = value;
      flapTop.textContent = value;
      el.classList.remove('go');
    }, FLIP_MS + 30),
  );
}

/**
 * Counts down to the first of `targets` (ascending) that is still in the future, so the clock starts over
 * for the next one. `onStageChange` gets the number of targets already reached.
 */
export function startFlipClock(root: HTMLElement, targets: Date[], onStageChange: (reached: number) => void) {
  const groups = {} as Record<Unit, HTMLElement>;
  root.textContent = '';
  for (const unit of Object.keys(LABELS) as Unit[]) {
    const group = document.createElement('div');
    group.className = 'flip-group';
    const digits = document.createElement('div');
    digits.className = 'flip-digits';
    const label = document.createElement('div');
    label.className = 'flip-label';
    label.textContent = LABELS[unit];
    group.append(digits, label);
    root.append(group);
    groups[unit] = digits;
  }

  const show = (unit: Unit, n: number, minDigits: number) => {
    const digits = groups[unit];
    const text = String(n).padStart(Math.max(minDigits, digits.childElementCount), '0');
    while (digits.childElementCount < text.length) digits.prepend(createDigit());
    Array.from(digits.children).forEach((el, i) => setDigit(el as HTMLElement, text[i]));
  };

  let stage = -1;
  const tick = () => {
    const time = now();
    const reached = targets.filter((target) => target.getTime() <= time).length;
    const left = reached < targets.length ? Math.floor((targets[reached].getTime() - time) / 1000) : 0;
    const days = Math.floor(left / 86400) + (reached < targets.length ? clockOffset.days : 0);
    show('days', days, 3);
    show('hours', Math.floor(left / 3600) % 24, 2);
    show('minutes', Math.floor(left / 60) % 60, 2);
    show('seconds', left % 60, 2);
    root.setAttribute(
      'aria-label',
      `Noch ${days} Tage, ${Math.floor(left / 3600) % 24} Stunden, ${Math.floor(left / 60) % 60} Minuten`,
    );
    if (reached !== stage) {
      stage = reached;
      onStageChange(reached);
    }
  };
  tick();
  window.setInterval(tick, 200);
}
