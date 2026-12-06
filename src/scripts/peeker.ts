// A smiley that peeks out from behind the clock box every now and then.

const SMILEY_SVG = `
<svg viewBox="0 0 64 64">
  <circle cx="32" cy="32" r="29" fill="#ffe600" stroke="#1a1a5e" stroke-width="3"/>
  <g fill="#1a1a5e"><ellipse cx="22" cy="25" rx="4" ry="6.5"/><ellipse cx="42" cy="25" rx="4" ry="6.5"/></g>
  <g fill="#fff"><circle cx="23.3" cy="22.5" r="1.4"/><circle cx="43.3" cy="22.5" r="1.4"/></g>
  <path d="M16 38q16 16 32 0" fill="none" stroke="#1a1a5e" stroke-width="3" stroke-linecap="round"/>
</svg>`;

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
      window.setTimeout(() => smiley.classList.remove('out'), rand(500, 1500));
    }
    window.setTimeout(peek, rand(7000, 20000));
  };
  window.setTimeout(peek, rand(7000, 20000));
}
