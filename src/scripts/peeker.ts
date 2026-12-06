// A smiley that peeks out from behind the clock box every now and then.
// Catch it with a click and it bursts into dozens of little smileys.

import { confetti } from './effects';

const SMILEY_FACE = `
  <circle cx="32" cy="32" r="29" fill="#ffe600" stroke="#1a1a5e" stroke-width="3"/>
  <g fill="#1a1a5e"><ellipse cx="22" cy="25" rx="4" ry="6.5"/><ellipse cx="42" cy="25" rx="4" ry="6.5"/></g>
  <g fill="#fff"><circle cx="23.3" cy="22.5" r="1.4"/><circle cx="43.3" cy="22.5" r="1.4"/></g>
  <path d="M16 38q16 16 32 0" fill="none" stroke="#1a1a5e" stroke-width="3" stroke-linecap="round"/>`;
const SMILEY_SVG = `<svg viewBox="0 0 64 64">${SMILEY_FACE}</svg>`;
// the face shrunk to fit a confetti piece (12x10 viewBox)
const SMILEY_SHAPES = [`<g transform="translate(1) scale(0.156)">${SMILEY_FACE}</g>`];

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Where on the box edge the smiley sits and which way it has to be turned to look out. */
const SIDES = [
  () => ({ left: rand(12, 88), top: 0, turn: 0 }),
  () => ({ left: 100, top: rand(20, 80), turn: 90 }),
  () => ({ left: rand(12, 88), top: 100, turn: 180 }),
  () => ({ left: 0, top: rand(20, 80), turn: -90 }),
];

export function startPeeker(smiley: HTMLElement) {
  smiley.innerHTML = SMILEY_SVG;

  // pointerdown instead of click: the smiley is only out for a moment
  smiley.addEventListener('pointerdown', () => {
    if (!smiley.classList.contains('out')) return;
    const box = smiley.getBoundingClientRect();
    // gone in an instant, no sliding back behind the box
    smiley.style.transition = 'none';
    smiley.classList.remove('out');
    const count = window.innerWidth < 600 ? 28 : 48;
    confetti(box.left + box.width / 2, box.top + box.height / 2, count, 180, 0.8, SMILEY_SHAPES, 2.4);
  });

  const peek = () => {
    if (!document.hidden) {
      const { left, top, turn } = SIDES[Math.floor(Math.random() * SIDES.length)]();
      // move to the new spot while hidden, without animating the way there
      smiley.style.transition = 'none';
      smiley.style.left = `${left}%`;
      smiley.style.top = `${top}%`;
      smiley.style.setProperty('--turn', `${turn}deg`);
      void smiley.offsetWidth;
      smiley.style.transition = '';
      smiley.classList.add('out');
      window.setTimeout(() => smiley.classList.remove('out'), rand(1000, 3000));
    }
    window.setTimeout(peek, rand(7000, 20000));
  };
  window.setTimeout(peek, rand(7000, 20000));
}
