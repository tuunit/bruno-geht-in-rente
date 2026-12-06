// Seasonal special effects. Every effect is a function that builds its SVG/DOM
// and returns a cleanup function.

import { clockOffset } from './flipclock';
import { OCCASIONS, type Occasion } from './occasions';

export type EffectName = Occasion | 'rente';
export const EFFECT_NAMES: EffectName[] = [...OCCASIONS, 'rente'];

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
const isSmall = () => window.innerWidth < 600;

function el(tag: string, className: string, html = ''): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  node.innerHTML = html;
  return node;
}

function setMessage(text: string, modifier = ''): () => void {
  const box = document.getElementById('fx-message')!;
  const line = el('p', `fx-line ${modifier}`);
  line.textContent = text;
  box.append(line);
  return () => line.remove();
}

// --------------------------------------------------------------- confetti --

const CONFETTI_COLORS = ['#ff2d95', '#ffe600', '#00d5ff', '#39e600', '#ff7a00', '#b44dff', '#ff3030'];
const CONFETTI_SHAPES = [
  '<rect width="10" height="6" rx="1"/>',
  '<circle cx="5" cy="5" r="4"/>',
  '<path d="M5 0l5 9H0z"/>',
  '<path d="M0 3q3-5 6 0t6 0v3q-3 5-6 0t-6 0z"/>',
];

function confettiLayer(): HTMLElement {
  let layer = document.getElementById('fx-confetti');
  if (!layer) {
    layer = el('div', 'fx-layer fx-confetti');
    layer.id = 'fx-confetti';
    layer.setAttribute('aria-hidden', 'true');
    document.body.append(layer);
  }
  return layer;
}

/** Shoot confetti from viewport position (x, y). `spread` is the cone around straight up, in degrees. */
export function confetti(x: number, y: number, count = 70, spread = 70, power = 1, shapes = CONFETTI_SHAPES, size = 1) {
  const layer = confettiLayer();
  for (let i = 0; i < count; i++) {
    const piece = el(
      'div',
      'confetti',
      `<svg viewBox="0 0 12 10" width="12" height="10" fill="${pick(CONFETTI_COLORS)}">${pick(shapes)}</svg>`,
    );
    const angle = ((-90 + rand(-spread, spread)) * Math.PI) / 180;
    const speed = rand(350, 950) * power;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    const gravity = 1300;
    const duration = rand(1.8, 3.2);
    const spin = rand(-900, 900);
    const scale = rand(0.7, 1.5) * size;
    const frames: Keyframe[] = [];
    const steps = 24;
    for (let s = 0; s <= steps; s++) {
      const t = (s / steps) * duration;
      const drag = 1 - Math.exp(-1.6 * t); // air resistance on the sideways movement
      frames.push({
        transform: `translate(${x + (vx * drag) / 1.6}px, ${y + vy * t + (gravity * t * t) / 2}px) rotate(${spin * t}deg) scale(${scale})`,
        opacity: s > steps - 4 ? (steps - s) / 4 : 1,
      });
    }
    layer.append(piece);
    piece.animate(frames, { duration: duration * 1000, easing: 'linear', fill: 'forwards' }).onfinish = () =>
      piece.remove();
  }
}

// ----------------------------------------------------------- cursor dodge --

const DODGE_RADIUS = 120;

// Pushes the flyers of a layer out of a circle around the mouse cursor. The
// offset goes into the `translate` property, which stacks with the CSS
// animations running on `transform`.
function avoidCursor(layer: HTMLElement, selector: string): () => void {
  const flyers = [...layer.querySelectorAll<HTMLElement>(selector)].map((node) => ({
    node,
    shape: node.querySelector('svg') ?? node,
    x: 0,
    y: 0,
  }));
  let pointer: { x: number; y: number } | null = null;
  let frame = 0;
  let last = 0;

  const tick = (now: number) => {
    const ease = 1 - Math.exp(-Math.min(now - last, 100) / 110);
    last = now;
    let moving = false;
    // read all positions first, then write, to avoid layout thrashing
    const boxes = pointer ? flyers.map((f) => f.shape.getBoundingClientRect()) : [];
    flyers.forEach((f, i) => {
      let targetX = 0;
      let targetY = 0;
      if (pointer) {
        const box = boxes[i];
        // where the flyer would be without its current dodge offset
        let dx = box.left + box.width / 2 - f.x - pointer.x;
        let dy = box.top + box.height / 2 - f.y - pointer.y;
        let dist = Math.hypot(dx, dy);
        const radius = DODGE_RADIUS + Math.max(box.width, box.height) / 2;
        if (dist < radius) {
          if (dist < 1) {
            // dead centre: keep dodging the way it already went
            dx = f.x || 1;
            dy = f.y;
            dist = Math.hypot(dx, dy);
          }
          const push = (radius - dist) * 0.9;
          targetX = (dx / dist) * push;
          targetY = (dy / dist) * push;
        }
      }
      f.x += (targetX - f.x) * ease;
      f.y += (targetY - f.y) * ease;
      if (Math.abs(f.x) < 0.1 && Math.abs(f.y) < 0.1 && !targetX && !targetY) {
        f.x = f.y = 0;
        f.node.style.translate = '';
      } else {
        moving = true;
        f.node.style.translate = `${f.x.toFixed(1)}px ${f.y.toFixed(1)}px`;
      }
    });
    frame = pointer || moving ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };
  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    pointer = { x: event.clientX, y: event.clientY };
    wake();
  };
  const onLeave = () => {
    pointer = null;
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  window.addEventListener('blur', onLeave);
  return () => {
    window.removeEventListener('pointermove', onMove);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('blur', onLeave);
    cancelAnimationFrame(frame);
  };
}

// ------------------------------------------------------- snow & christmas --

function snowflakeSvg(variant: number): string {
  const arm =
    variant === 0
      ? 'M0 0V-10M0-6l-3-3M0-6l3-3'
      : variant === 1
        ? 'M0 0V-10M0-4l-3-2M0-4l3-2M0-7l-2-2M0-7l2-2'
        : 'M0 0V-9M-2-9h4';
  const arms = [0, 60, 120, 180, 240, 300].map((r) => `<path d="${arm}" transform="rotate(${r})"/>`).join('');
  return (
    `<svg viewBox="-12 -12 24 24" fill="none" stroke-linecap="round">` +
    `<g stroke="#7fb4ff" stroke-width="3.2">${arms}</g><g stroke="#fff" stroke-width="1.4">${arms}</g></svg>`
  );
}

function snow(): () => void {
  const layer = el('div', 'fx-layer fx-snow');
  layer.setAttribute('aria-hidden', 'true');
  const count = isSmall() ? 22 : 45;
  for (let i = 0; i < count; i++) {
    const flake = el('div', 'snowflake', `<div class="snowflake-sway">${snowflakeSvg(i % 3)}</div>`);
    const size = rand(12, 34);
    const fall = rand(7, 18);
    flake.style.cssText = `left:${rand(0, 100)}%;width:${size}px;height:${size}px;opacity:${rand(0.6, 1)};animation-duration:${fall}s;animation-delay:${-rand(0, fall)}s`;
    (flake.firstElementChild as HTMLElement).style.cssText = `animation-duration:${rand(2.5, 6)}s;animation-delay:${-rand(0, 6)}s`;
    layer.append(flake);
  }
  document.body.append(layer);
  const unDodge = avoidCursor(layer, '.snowflake');
  return () => {
    unDodge();
    layer.remove();
  };
}

function christmas(): () => void {
  return setMessage('🎄 Frohe Weihnachten, Bruno!!! 🎄');
}

/** Bescherung: three presents under the clocks on Christmas Eve. */
function presents(): () => void {
  const stage = document.getElementById('fx-stage')!;
  const box = el('div', 'fx-presents', '<div class="present-row"></div><p class="blink">&gt;&gt; Klick die Geschenke an! &lt;&lt;</p>');
  const gifts = [
    presentButton(['#e0202a', '#7a0a10', '#ff4d55', '#2fbf3a', '#157a1d']),
    presentButton(['#1f9d3a', '#0b5a1c', '#3fc45c', '#ffe600', '#b39b00']),
    presentButton(['#f2f2f2', '#8d8da8', '#ffffff', '#e0202a', '#7a0a10'], '#ffb3b8'),
  ];
  box.firstElementChild!.append(...gifts.map((gift) => gift.button));
  stage.append(box);
  return () => {
    gifts.forEach((gift) => gift.dispose());
    box.remove();
  };
}

// --------------------------------------------------------------- birthday --

const CAKE_SVG = `
<svg class="cake" viewBox="0 0 240 220" role="img" aria-label="Geburtstagstorte">
  <ellipse cx="120" cy="200" rx="112" ry="14" fill="#d9d9e8" stroke="#8d8da8" stroke-width="3"/>
  <rect x="30" y="120" width="180" height="78" rx="10" fill="#8a4b20" stroke="#4a2408" stroke-width="3"/>
  <path d="M30 140q15 22 30 0t30 0 30 0 30 0 30 0 30 0v-12q0-10-10-10H40q-10 0-10 10z" fill="#ff8ad1" stroke="#c2338b" stroke-width="3"/>
  <rect x="55" y="72" width="130" height="50" rx="9" fill="#f6d9a8" stroke="#a8742c" stroke-width="3"/>
  <path d="M55 90q13 18 26 0t26 0 26 0 26 0 26 0v-9q0-9-9-9H64q-9 0-9 9z" fill="#fff" stroke="#b9b9c9" stroke-width="3"/>
  <g fill="#ff2d2d" stroke="#a00" stroke-width="1.5">
    <circle cx="75" cy="160" r="6"/><circle cx="120" cy="170" r="6"/><circle cx="165" cy="160" r="6"/>
  </g>
  ${[80, 107, 133, 160]
    .map(
      (x, i) => `
  <rect x="${x - 4}" y="40" width="8" height="34" rx="2" fill="${['#00c8ff', '#ffe600', '#7dff5a', '#ff7a00'][i]}" stroke="#333" stroke-width="1.5"/>
  <path class="flame" style="animation-delay:${-i * 0.13}s" d="M${x} 14q9 12 0 22q-9-10 0-22z" fill="#ffb300" stroke="#ff5a00" stroke-width="2"/>`,
    )
    .join('')}
</svg>`;

/** [box, box outline, lid, ribbon, ribbon outline] */
type PresentColors = [string, string, string, string, string];
const BIRTHDAY_PRESENT: PresentColors = ['#2f6bff', '#12327f', '#4d84ff', '#ffe600', '#b39b00'];

const presentSvg = ([box, outline, lid, ribbon, ribbonOutline]: PresentColors, dots: string) => `
<svg class="present" viewBox="0 0 180 190" aria-hidden="true">
  <rect x="22" y="78" width="136" height="104" rx="4" fill="${box}" stroke="${outline}" stroke-width="4"/>
  <rect x="78" y="78" width="24" height="104" fill="${ribbon}" stroke="${ribbonOutline}" stroke-width="3"/>
  <g fill="${dots}" opacity=".85"><circle cx="45" cy="105" r="5"/><circle cx="130" cy="120" r="5"/><circle cx="52" cy="155" r="5"/><circle cx="138" cy="162" r="5"/></g>
  <g class="present-lid">
    <rect x="12" y="54" width="156" height="30" rx="4" fill="${lid}" stroke="${outline}" stroke-width="4"/>
    <rect x="76" y="54" width="28" height="30" fill="${ribbon}" stroke="${ribbonOutline}" stroke-width="3"/>
    <path d="M90 54C60 20 34 22 40 40s30 16 50 14zM90 54c30-34 56-32 50-14s-30 16-50 14z" fill="${ribbon}" stroke="${ribbonOutline}" stroke-width="3"/>
    <circle cx="90" cy="52" r="8" fill="${ribbon}" stroke="${ribbonOutline}" stroke-width="3"/>
  </g>
</svg>`;

/** A present that pops its lid and throws confetti when clicked. */
function presentButton(colors: PresentColors, dots = '#fff', label = ''): { button: HTMLButtonElement; dispose: () => void } {
  const button = el('button', 'present-button', presentSvg(colors, dots) + label) as HTMLButtonElement;
  button.type = 'button';
  button.setAttribute('aria-label', 'Geschenk öffnen');
  let closeTimer = 0;
  button.addEventListener('click', () => {
    const box = button.querySelector('svg')!.getBoundingClientRect();
    confetti(box.left + box.width / 2, box.top + box.height * 0.42, isSmall() ? 60 : 110, 55);
    button.classList.add('open');
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => button.classList.remove('open'), 3500);
  });
  return { button, dispose: () => window.clearTimeout(closeTimer) };
}

function birthday(): () => void {
  const stage = document.getElementById('fx-stage')!;
  const party = el('div', 'fx-birthday', CAKE_SVG);
  const present = presentButton(BIRTHDAY_PRESENT, '#fff', '<span class="blink">&gt;&gt; Klick mich! &lt;&lt;</span>');
  party.append(present.button);
  stage.append(party);

  const unMessage = setMessage('🎂 Alles Gute zum Geburtstag, Bruno!!! 🎂');
  return () => {
    present.dispose();
    party.remove();
    unMessage();
  };
}

// ----------------------------------------------------------------- easter --

function grassSvg(className: string, colors: string[], minHeight: number, maxHeight: number): string {
  const width = 1600;
  let blades = '';
  for (let x = -5; x < width; x += rand(5, 9)) {
    const h = rand(minHeight, maxHeight);
    const lean = rand(-12, 12);
    blades += `<path fill="${pick(colors)}" d="M${x.toFixed(1)} 100q${(lean / 3).toFixed(1)} ${(-h * 0.6).toFixed(1)} ${(4 + lean).toFixed(1)} ${(-h).toFixed(1)}q${(-lean / 2).toFixed(1)} ${(h * 0.5).toFixed(1)} ${(5 - lean).toFixed(1)} ${h.toFixed(1)}z"/>`;
  }
  return `<svg class="${className}" viewBox="0 0 ${width} 100" preserveAspectRatio="xMidYMax slice">${blades}</svg>`;
}

const EGG_PATH = 'M30 2C46 2 58 30 58 48a28 28 0 0 1-56 0C2 30 14 2 30 2z';
const EGG_DESIGNS = [
  (id: string) =>
    `<g clip-path="url(#${id})"><rect width="60" height="80" fill="#ff6fb5"/><path d="M0 28l7.5-8 7.5 8 7.5-8 7.5 8 7.5-8 7.5 8 7.5-8 7.5 8v10H0z" fill="#ffe600"/><rect y="50" width="60" height="9" fill="#7be3ff"/></g>`,
  (id: string) =>
    `<g clip-path="url(#${id})"><rect width="60" height="80" fill="#7be3ff"/><g fill="#fff"><circle cx="16" cy="26" r="5"/><circle cx="40" cy="20" r="5"/><circle cx="30" cy="42" r="5"/><circle cx="12" cy="56" r="5"/><circle cx="46" cy="58" r="5"/></g></g>`,
  (id: string) =>
    `<g clip-path="url(#${id})"><rect width="60" height="80" fill="#ffe600"/><rect y="18" width="60" height="8" fill="#b44dff"/><rect y="34" width="60" height="8" fill="#39c900"/><rect y="50" width="60" height="8" fill="#ff7a00"/></g>`,
  (id: string) =>
    `<g clip-path="url(#${id})"><rect width="60" height="80" fill="#b58cff"/><path d="M0 36q7.5-12 15 0t15 0 15 0 15 0v10q-7.5 12-15 0t-15 0-15 0-15 0z" fill="#fff36b"/></g>`,
];

let eggId = 0;
function eggSvg(design: number): string {
  const id = `egg-clip-${eggId++}`;
  return (
    `<svg viewBox="0 0 60 80"><clipPath id="${id}"><path d="${EGG_PATH}"/></clipPath>` +
    `${EGG_DESIGNS[design % EGG_DESIGNS.length](id)}<path d="${EGG_PATH}" fill="none" stroke="#5a3d1a" stroke-width="2.5"/></svg>`
  );
}

function butterflySvg(color: string, accent: string): string {
  const wing = `<path d="M0 0C-8-22-34-24-32-6-31 6-14 6 0 2 -12 8-26 12-22 24-18 32-4 22 0 6z" fill="${color}" stroke="#3a2a1a" stroke-width="1.5"/><circle cx="-20" cy="-6" r="4" fill="${accent}"/><circle cx="-13" cy="17" r="3" fill="${accent}"/>`;
  return (
    `<svg viewBox="-36 -30 72 62"><g class="wing">${wing}</g><g transform="scale(-1 1)"><g class="wing">${wing}</g></g>` +
    `<ellipse cx="0" cy="3" rx="2.6" ry="13" fill="#3a2a1a"/><path d="M-1-9q-4-9-9-11M1-9q4-9 9-11" fill="none" stroke="#3a2a1a" stroke-width="1.3" stroke-linecap="round"/></svg>`
  );
}

function easter(): () => void {
  const meadow = el('div', 'fx-meadow');
  meadow.setAttribute('aria-hidden', 'true');
  meadow.innerHTML = grassSvg('grass grass-back', ['#1f8a1f', '#2aa02a', '#187a18'], 55, 95);
  const eggs = isSmall() ? 3 : 5;
  for (let i = 0; i < eggs; i++) {
    const size = rand(34, 52);
    const roll = rand(13, 24);
    const egg = el('div', 'egg', `<div class="egg-hop"><div class="egg-roll">${eggSvg(i)}</div></div>`);
    const reverse = i % 2 === 1 ? 'animation-direction:reverse;' : '';
    egg.style.cssText = `width:${size}px;bottom:${rand(2, 14)}px;animation-duration:${roll}s;animation-delay:${-rand(0, roll)}s;${reverse}`;
    // one full turn per egg circumference keeps the rolling believable
    egg.querySelector<HTMLElement>('.egg-roll')!.style.cssText = `animation-duration:${((roll * size * 3.6) / (window.innerWidth + 160)).toFixed(2)}s;${reverse}`;
    // pointerdown instead of click: the egg is a moving target
    egg.addEventListener('pointerdown', () => {
      const hop = egg.firstElementChild as HTMLElement;
      hop.classList.remove('hop');
      void hop.offsetWidth;
      hop.classList.add('hop');
    });
    meadow.append(egg);
  }
  meadow.insertAdjacentHTML('beforeend', grassSvg('grass grass-front', ['#35c435', '#49d649', '#2bb52b'], 30, 62));

  const sky = el('div', 'fx-layer fx-butterflies');
  sky.setAttribute('aria-hidden', 'true');
  const palette = [
    ['#ff9d00', '#fff'],
    ['#ff5fc0', '#ffe600'],
    ['#5fb8ff', '#fff'],
    ['#c6ff3d', '#ff5fc0'],
    ['#b98cff', '#ffe600'],
  ];
  const butterflies = isSmall() ? 3 : 5;
  for (let i = 0; i < butterflies; i++) {
    const [color, accent] = palette[i % palette.length];
    const fly = rand(14, 26);
    const bob = rand(2.2, 4.5);
    const butterfly = el(
      'div',
      'butterfly',
      `<div class="butterfly-bob" style="animation-duration:${bob}s;animation-delay:${-rand(0, bob)}s">${butterflySvg(color, accent)}</div>`,
    );
    butterfly.style.cssText = `top:${rand(12, 68)}%;width:${rand(34, 54)}px;animation-duration:${fly}s;animation-delay:${-rand(0, fly * 2)}s`;
    sky.append(butterfly);
  }

  document.body.append(sky, meadow);
  const unDodge = avoidCursor(sky, '.butterfly');
  document.body.classList.add('has-meadow');
  const unMessage = setMessage('🐣 Frohe Ostern, Bruno! 🐣');
  return () => {
    unDodge();
    sky.remove();
    meadow.remove();
    document.body.classList.remove('has-meadow');
    unMessage();
  };
}

// ------------------------------------------------------- retirement party --

function rente(): () => void {
  document.body.classList.add('is-retired');
  const fire = () => {
    if (document.hidden) return;
    confetti(rand(0.15, 0.85) * window.innerWidth, window.innerHeight * rand(0.35, 0.7), isSmall() ? 35 : 60, 80, 0.9);
  };
  fire();
  const interval = window.setInterval(fire, 1300);
  return () => {
    window.clearInterval(interval);
    document.body.classList.remove('is-retired');
  };
}

// ------------------------------------------------------ weekend & monday --

function weekend(): () => void {
  return setMessage('🎉 Hoch die Hände, Wochenende!!! 🎉');
}

function monday(): () => void {
  return setMessage('😩 Schon wieder Montag … Durchhalten, Bruno!', 'fx-line-grumpy');
}

// --------------------------------------------------------------- new year --

function newyear(): () => void {
  const layer = el('div', 'fx-layer fx-fireworks');
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);

  const burst = (x: number, y: number) => {
    const color = pick(CONFETTI_COLORS);
    const second = pick(CONFETTI_COLORS);
    const rays = 16;
    let shapes = '';
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const r = i % 2 ? 46 : 34;
      shapes +=
        `<line x1="${(cos * 8).toFixed(1)}" y1="${(sin * 8).toFixed(1)}" x2="${(cos * r).toFixed(1)}" y2="${(sin * r).toFixed(1)}" stroke="${i % 2 ? color : second}"/>` +
        `<circle cx="${(cos * (r + 3)).toFixed(1)}" cy="${(sin * (r + 3)).toFixed(1)}" r="2" fill="#fff"/>`;
    }
    const size = rand(150, 300);
    const star = el(
      'div',
      'firework',
      `<svg viewBox="-52 -52 104 104" stroke-width="2.5" stroke-linecap="round">${shapes}</svg>`,
    );
    star.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;margin:${-size / 2}px 0 0 ${-size / 2}px`;
    layer.append(star);
    star.animate(
      [
        { transform: 'scale(0.05)', opacity: 1 },
        { transform: 'scale(1)', opacity: 1, offset: 0.45 },
        { transform: 'scale(1.15) translateY(14px)', opacity: 0 },
      ],
      { duration: rand(1200, 1800), easing: 'ease-out', fill: 'forwards' },
    ).onfinish = () => star.remove();
  };

  const launch = () => {
    if (document.hidden) return;
    const x = rand(0.08, 0.92) * window.innerWidth;
    const y = rand(0.1, 0.5) * window.innerHeight;
    const rocket = el('div', 'rocket');
    layer.append(rocket);
    rocket.animate(
      [
        { transform: `translate(${x}px, ${window.innerHeight}px)`, opacity: 1 },
        { transform: `translate(${x}px, ${y}px)`, opacity: 0.3 },
      ],
      { duration: rand(500, 800), easing: 'ease-out', fill: 'forwards' },
    ).onfinish = () => {
      rocket.remove();
      burst(x, y);
    };
  };

  launch();
  const interval = window.setInterval(launch, isSmall() ? 1100 : 700);
  const unMessage = setMessage('🎆 Guten Rutsch, Bruno! Wieder ein Jahr weniger!!! 🎆');
  return () => {
    window.clearInterval(interval);
    layer.remove();
    unMessage();
  };
}

// --------------------------------------------------------------- nikolaus --

const BOOT_SVG = `
<svg class="boot" viewBox="0 0 170 190" aria-hidden="true">
  <g class="boot-sweets">
    <path d="M66 70V30q0-16 14-16t14 14" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round"/>
    <path d="M66 70V30q0-16 14-16t14 14" fill="none" stroke="#e00000" stroke-width="11" stroke-linecap="round" stroke-dasharray="9 9"/>
    <path d="M104 72l12-44" stroke="#f3e2c0" stroke-width="5" stroke-linecap="round"/>
    <circle cx="118" cy="22" r="17" fill="#ff6fb5" stroke="#b3136b" stroke-width="3"/>
    <path d="M118 22a5 5 0 1 1 5 5 10 10 0 1 1-10-10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    <path d="M84 72l-2-30 10-8 10 8-2 30z" fill="#7a4a1e" stroke="#3d2208" stroke-width="3"/>
  </g>
  <path d="M52 66h62v62q46 2 48 34v14H52z" fill="#e00000" stroke="#7a0000" stroke-width="4" stroke-linejoin="round"/>
  <path d="M52 176h110v6H52z" fill="#3a2a1a" stroke="#1d130a" stroke-width="3" stroke-linejoin="round"/>
  <rect x="44" y="56" width="78" height="26" rx="13" fill="#fff" stroke="#b9b9c9" stroke-width="3"/>
  <path d="M72 118l5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1z" fill="#ffe600" stroke="#b39b00" stroke-width="2"/>
</svg>`;

const SWEET_SHAPES = [
  '<path d="M0 2l3 3-3 3zM12 2l-3 3 3 3z"/><ellipse cx="6" cy="5" rx="3.6" ry="3"/>',
  '<circle cx="6" cy="5" r="4"/><path d="M6 1a4 4 0 0 1 0 8" fill="#fff" opacity=".7"/>',
  '<path d="M6 0l1.6 3.4 3.7.4-2.8 2.5.8 3.7L6 8.1 2.7 10l.8-3.700L.7 3.800l3.7-.4z"/>',
  '<rect x="1" y="2" width="10" height="6" rx="1" fill="#7a4a1e"/><path d="M1 5h10M4.3 2v6M7.7 2v6" stroke="#3d2208" stroke-width=".6"/>',
];

/** A clickable SVG prop below the clock that throws things when clicked. */
function clickableProp(className: string, label: string, svg: string, hint: string, onClick: (box: DOMRect) => void) {
  const stage = document.getElementById('fx-stage')!;
  const wrap = el(
    'div',
    `fx-prop ${className}`,
    `<button type="button" class="prop-button" aria-label="${label}">${svg}<span class="blink">${hint}</span></button>`,
  );
  stage.append(wrap);
  const button = wrap.querySelector<HTMLButtonElement>('button')!;
  let timer = 0;
  button.addEventListener('click', () => {
    onClick(button.querySelector('svg')!.getBoundingClientRect());
    button.classList.remove('pop');
    void button.offsetWidth;
    button.classList.add('pop');
    window.clearTimeout(timer);
    timer = window.setTimeout(() => button.classList.remove('pop'), 600);
  });
  return () => {
    window.clearTimeout(timer);
    wrap.remove();
  };
}

function nikolaus(): () => void {
  const unProp = clickableProp('fx-nikolaus', 'Nikolausstiefel schütteln', BOOT_SVG, '&gt;&gt; Klick mich! &lt;&lt;', (box) =>
    confetti(box.left + box.width * 0.5, box.top + box.height * 0.3, isSmall() ? 30 : 50, 45, 0.85, SWEET_SHAPES, 2.2),
  );
  const unMessage = setMessage('🎅 Der Nikolaus war da, Bruno! 🎅');
  return () => {
    unProp();
    unMessage();
  };
}

// -------------------------------------------------------------- halloween --

const PUMPKIN_SVG = `
<svg class="pumpkin" viewBox="0 0 200 170" aria-hidden="true">
  <path d="M96 30q-2-18 12-24l6 8q-8 4-6 16z" fill="#3f8a1f" stroke="#1f4a0c" stroke-width="3" stroke-linejoin="round"/>
  <g fill="#ff8a00" stroke="#a84a00" stroke-width="4">
    <ellipse cx="50" cy="98" rx="42" ry="60"/><ellipse cx="150" cy="98" rx="42" ry="60"/>
    <ellipse cx="76" cy="98" rx="42" ry="66"/><ellipse cx="124" cy="98" rx="42" ry="66"/>
    <ellipse cx="100" cy="98" rx="34" ry="68"/>
  </g>
  <g class="pumpkin-glow" fill="#ffe600" stroke="#5a2600" stroke-width="3" stroke-linejoin="round">
    <path d="M58 86l18-22 14 22z"/><path d="M110 86l14-22 18 22z"/><path d="M100 92l8 14H92z"/>
    <path d="M48 112l14 8 10-8 10 10 9-8 9 8 9-8 9 8 10-10 10 8 14-8q-8 34-52 34t-52-34z"/>
  </g>
</svg>`;

function batSvg(): string {
  const wing =
    '<path d="M-2-2C-10-16-28-16-40-4q6 0 7 8 5-6 9 0 5-6 9 0 6-5 13 4z" fill="#1c1228" stroke="#b44dff" stroke-width="1.2" stroke-linejoin="round"/>';
  return (
    `<svg viewBox="-42 -20 84 36"><g class="wing">${wing}</g><g transform="scale(-1 1)"><g class="wing">${wing}</g></g>` +
    '<path d="M-5-8l1-8 4 5 4-5 1 8q3 6 0 14-5 6-10 0-3-8 0-14z" fill="#1c1228" stroke="#b44dff" stroke-width="1.2" stroke-linejoin="round"/>' +
    '<circle cx="-2.2" cy="-5" r="1.2" fill="#ffe600"/><circle cx="2.2" cy="-5" r="1.2" fill="#ffe600"/></svg>'
  );
}

function halloween(): () => void {
  const sky = el('div', 'fx-layer fx-bats');
  sky.setAttribute('aria-hidden', 'true');
  const bats = isSmall() ? 4 : 7;
  for (let i = 0; i < bats; i++) {
    const fly = rand(9, 18);
    const bob = rand(1.2, 2.6);
    const bat = el(
      'div',
      'butterfly bat',
      `<div class="butterfly-bob" style="animation-duration:${bob}s;animation-delay:${-rand(0, bob)}s">${batSvg()}</div>`,
    );
    bat.style.cssText = `top:${rand(8, 70)}%;width:${rand(46, 84)}px;animation-duration:${fly}s;animation-delay:${-rand(0, fly * 2)}s`;
    sky.append(bat);
  }
  document.body.append(sky);
  const unDodge = avoidCursor(sky, '.butterfly');
  document.body.classList.add('is-halloween');
  const unProp = clickableProp('fx-halloween', 'Kürbis erschrecken', PUMPKIN_SVG, '&gt;&gt; Buh! &lt;&lt;', (box) =>
    confetti(box.left + box.width / 2, box.top + box.height * 0.4, isSmall() ? 30 : 50, 60, 0.85, SWEET_SHAPES, 2.2),
  );
  const unMessage = setMessage('🎃 Süßes oder Saures, Bruno! 🎃');
  return () => {
    unDodge();
    sky.remove();
    document.body.classList.remove('is-halloween');
    unProp();
    unMessage();
  };
}

// --------------------------------------------------------------- vatertag --

function wheelSvg(cx: number): string {
  const spokes = [0, 45, 90, 135].map((r) => `<path d="M-15 0h30" transform="rotate(${r})"/>`).join('');
  return (
    `<g transform="translate(${cx} 112)"><g class="wheel" stroke="#3d2208" stroke-width="3">` +
    `<circle r="17" fill="#c9a26b" stroke-width="5"/>${spokes}<circle r="4" fill="#3d2208"/></g></g>`
  );
}

const WAGON_SVG = `
<svg viewBox="0 0 250 132">
  <path d="M196 92l44-52" stroke="#3d2208" stroke-width="6" stroke-linecap="round"/>
  <path d="M232 34l14 12" stroke="#3d2208" stroke-width="7" stroke-linecap="round"/>
  <g stroke="#3a2a00" stroke-width="2">
    ${[62, 76, 90, 104, 118, 132].map((x) => `<rect x="${x}" y="22" width="9" height="26" rx="3" fill="#6b3d12"/><rect x="${x + 1.5}" y="16" width="6" height="8" fill="#e8c020"/>`).join('')}
  </g>
  <rect x="54" y="40" width="96" height="34" rx="3" fill="#ffd500" stroke="#8a6a00" stroke-width="3"/>
  <path d="M64 50h76v14H64z" fill="#fff3a0" stroke="#8a6a00" stroke-width="2"/>
  <text x="102" y="61.5" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="12" fill="#8a2a00">BRUNO</text>
  <path d="M20 58h180l-10 44H30z" fill="#b97a3a" stroke="#3d2208" stroke-width="4" stroke-linejoin="round"/>
  <path d="M24 73h172M27 88h166" stroke="#3d2208" stroke-width="2.5" opacity=".6"/>
  ${wheelSvg(58)}${wheelSvg(162)}
</svg>`;

function vatertag(): () => void {
  const road = el('div', 'fx-road', `<div class="wagon"><div class="wagon-bump">${WAGON_SVG}</div></div>`);
  road.setAttribute('aria-hidden', 'true');
  document.body.append(road);
  document.body.classList.add('has-meadow');
  const unMessage = setMessage('🍺 Schönen Vatertag, Bruno! Prost!!! 🍺');
  return () => {
    road.remove();
    document.body.classList.remove('has-meadow');
    unMessage();
  };
}

// ------------------------------------------------------------ april fools --

const APRIL_SECONDS_PER_DAY = 30;

/**
 * One extra day (on the clocks and their deadlines) for every 30 seconds since local midnight,
 * so every visitor sees the same number. The rest of the clock keeps counting down.
 */
function april(): () => void {
  const format = new Intl.DateTimeFormat('de-DE', { dateStyle: 'long', timeZone: 'Europe/Berlin' });
  const deadlines = Array.from(document.querySelectorAll<HTMLElement>('.deadline-date')).map((node) => {
    const extra = el('span', 'deadline-extra');
    node.after(extra);
    return { node, extra, original: node.textContent, target: new Date(node.dataset.date!) };
  });
  const update = () => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.floor((now.getTime() - midnight.getTime()) / (APRIL_SECONDS_PER_DAY * 1000));
    if (days === clockOffset.days) return;
    clockOffset.days = days;
    for (const { node, extra, target } of deadlines) {
      const shifted = new Date(target);
      shifted.setDate(target.getDate() + days);
      node.textContent = format.format(shifted);
      extra.textContent = days > 0 ? ` + ${days} ${days === 1 ? 'Tag' : 'Tage'}` : '';
    }
  };
  update();
  const interval = window.setInterval(update, 500);
  return () => {
    window.clearInterval(interval);
    clockOffset.days = 0;
    for (const { node, extra, original } of deadlines) {
      node.textContent = original;
      extra.remove();
    }
  };
}

// ---------------------------------------------------------------- manager --

const EFFECTS: Record<EffectName, () => () => void> = {
  snow,
  christmas,
  presents,
  birthday,
  easter,
  weekend,
  monday,
  newyear,
  nikolaus,
  halloween,
  vatertag,
  april,
  rente,
};
const running = new Map<EffectName, () => void>();

export function enable(name: EffectName) {
  if (!running.has(name)) running.set(name, EFFECTS[name]());
}

export function disable(name: EffectName) {
  running.get(name)?.();
  running.delete(name);
}

export function setActive(names: EffectName[]) {
  for (const name of EFFECT_NAMES) (names.includes(name) ? enable : disable)(name);
}

export const activeEffects = () => [...running.keys()];
