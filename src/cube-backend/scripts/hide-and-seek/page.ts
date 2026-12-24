/** The page: its map, its dials, and what is counted of the rounds played on it. */
import { type Room, roomNumber } from '@/cube/entities/world';

import { strolled } from '../lib/simulated';
import { drawn, paintsOf, type View } from './draw';
import { homeOn, HUNTED_FLOORS } from './home';
import { type Round, roundIn } from './hunt';
import type { Steer } from './stride';

function byId<Kind extends HTMLElement>(
  id: string,
  kind: new () => Kind,
): Kind {
  const element = document.querySelector(`#${id}`);
  if (!(element instanceof kind)) throw new Error(`No #${id} on the page`);
  return element;
}

const page = {
  map: byId('map', HTMLCanvasElement),
  inSight: byId('in-sight', HTMLElement),
  hiding: byId('hiding', HTMLElement),
  here: byId('here', HTMLElement),
  where: byId('where', HTMLElement),
  hides: byId('rule-hides', HTMLInputElement),
  comes: byId('rule-comes', HTMLInputElement),
  apart: byId('apart', HTMLInputElement),
  many: byId('many', HTMLInputElement),
  manyIs: byId('many-is', HTMLOutputElement),
  matches: byId('matches', HTMLInputElement),
  matchesAre: byId('matches-are', HTMLOutputElement),
  floor: byId('floor', HTMLSelectElement),
  another: byId('another', HTMLButtonElement),
  own: byId('own', HTMLInputElement),
  all: byId('all', HTMLInputElement),
  walks: byId('walks', HTMLInputElement),
  looks: byId('looks', HTMLInputElement),
  run: byId('run', HTMLButtonElement),
  match: byId('match', HTMLButtonElement),
  wait: byId('wait', HTMLElement),
  over: byId('over', HTMLElement),
  lasted: byId('lasted', HTMLElement),
  again: byId('again', HTMLButtonElement),
  tallies: {
    hides: {
      bar: byId('hides-bar', HTMLElement),
      is: byId('hides-is', HTMLElement),
    },
    comes: {
      bar: byId('comes-bar', HTMLElement),
      is: byId('comes-is', HTMLElement),
    },
  },
};

const canvas = page.map.getContext('2d');
if (canvas === null) throw new Error('No canvas to draw on');
const view: View = {
  context: canvas,
  width: 1,
  height: 1,
  across: 9,
  showsAll: true,
  paints: paintsOf(page.map),
};

/** Looks at the avengers under each rule, and those of them with two or more in sight. */
const tallies = {
  hides: { looks: 0, two: 0 },
  comes: { looks: 0, two: 0 },
};

/** A room as the game names it. */
const named = (room: Room): string =>
  `Room #${roomNumber(room).toLocaleString('en')}, floor ${room.n}`;

const ruleOf = () => (page.hides.checked ? 'hides' : 'comes');

for (const floor of HUNTED_FLOORS)
  page.floor.add(
    new Option(`Floor ${floor}`, String(floor), floor === 20, floor === 20),
  );

const somewhere = (): Room =>
  homeOn(Number(page.floor.value), page.own.checked, Math.random);

let home = somewhere();
let round = begun();

function begun(): Round {
  page.over.hidden = true;
  page.wait.hidden = true;
  page.manyIs.textContent = page.many.value;
  page.matchesAre.textContent = page.matches.value;
  page.apart.disabled = !page.hides.checked;
  page.where.textContent = `Started in ${named(home).toLowerCase()}`;
  const rules = {
    pack: Number(page.many.value),
    isHiding: page.hides.checked,
    isApart: page.apart.checked,
    isOwned: page.own.checked,
    matchbox: Number(page.matches.value),
  };
  return roundIn(home, rules, Math.random, Date.now());
}

const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Says what share of the time under each rule two or more were in sight. */
function tell(): void {
  for (const rule of ['hides', 'comes'] as const) {
    const { looks, two } = tallies[rule];
    const { bar, is } = page.tallies[rule];
    const share = looks === 0 ? 0 : (100 * two) / looks;
    bar.style.width = `${share}%`;
    is.textContent =
      looks === 0
        ? 'Not played yet'
        : `${share.toFixed(share > 0 && share < 10 ? 1 : 0)}% of ${clock(looks / 10)}`;
  }
}

const held = new Set<string>();
const WAYS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};
/** Where on the map a finger or a mouse is held, in pixels from its middle. */
let pointed: { x: number; y: number } | null = null;
/** Which way a mouse is from the middle of the map, null while it is off it. */
let looks: number | null = null;
let isRunning = false;

/** The room the page walks to by itself, and the one it came from. */
let stroll: { to: Room; from: Room } | null = null;

/** Rooms off at which one that comes has the page strike a match as it walks by itself. */
const NEAR = 1.3;

function strolling(): Steer {
  const { level, player } = round;
  stroll ??= { to: round.room(), from: round.room() };
  const middle = level.spotOf(stroll.to, 0.5, 0.5);
  let [east, south] = [middle.x - player.x, middle.y - player.y];
  if (Math.hypot(east, south) < 0.05) {
    const { to, from } = stroll;
    stroll = { to: strolled(to, from, Math.random()), from: to };
    [east, south] = [0, 0];
  }
  const far = Math.hypot(east, south);
  const isNear = round
    .avengers()
    .some(
      ({ x, y, hides }) =>
        !hides && Math.hypot(x - player.x, y - player.y) < NEAR,
    );
  if (isNear) round.strike();
  const paces = far === 0 ? 1 : far;
  return {
    east: east / paces,
    south: south / paces,
    isRunning: false,
    looks: null,
  };
}

function steered(): Steer {
  const isFast = isRunning || held.has('ShiftLeft') || held.has('ShiftRight');
  const keys = [...held].flatMap((key) => {
    const way = WAYS[key];
    return way === undefined ? [] : [way];
  });
  if (keys.length > 0 || pointed !== null) stopStrolling();
  if (keys.length > 0) {
    const east = keys.reduce((sum, [x]) => sum + x, 0);
    const south = keys.reduce((sum, [, y]) => sum + y, 0);
    return { east, south, isRunning: isFast, looks };
  }
  if (pointed !== null) {
    const far = Math.hypot(pointed.x, pointed.y);
    const isFar = far > 12;
    return {
      east: isFar ? pointed.x / far : 0,
      south: isFar ? pointed.y / far : 0,
      isRunning: isFast,
      looks: isFar ? null : looks,
    };
  }
  return page.walks.checked
    ? strolling()
    : { east: 0, south: 0, isRunning: false, looks };
}

function stopStrolling(): void {
  page.walks.checked = false;
  stroll = null;
}

/** Begins a round anew, which takes a second or so, once the page has said that they are on their way. */
function begin(): void {
  page.wait.hidden = false;
  page.over.hidden = true;
  requestAnimationFrame(() => {
    setTimeout(() => {
      stroll = null;
      round = begun();
      page.map.focus({ preventScroll: true });
    });
  });
}

function newTallies(): void {
  for (const tally of Object.values(tallies)) {
    tally.looks = 0;
    tally.two = 0;
  }
}

let was = performance.now();
let isOver = false;

function frame(at: number): void {
  const seconds = Math.min(0.1, (at - was) / 1000);
  was = at;
  const isTold = round.step(seconds, steered());
  view.showsAll = page.all.checked;
  const inSight = drawn(view, round);
  const hunting = round.avengers().filter(({ state }) => state !== 'homing');
  page.inSight.textContent = String(inSight.length);
  const waiting = hunting.filter(({ hides }) => hides).length;
  const elsewhere = round.elsewhere();
  page.hiding.textContent = [
    `${hunting.length - waiting} coming for you`,
    ...(waiting === 0 ? [] : [`${waiting} waiting`]),
    ...(elsewhere === 0 ? [] : [`${elsewhere} on another floor`]),
  ].join(', ');
  if (isTold) {
    page.here.textContent = named(round.room());
    const tally = tallies[ruleOf()];
    tally.looks += 1;
    if (inSight.length > 1) tally.two += 1;
    tell();
  }
  const burns = round.burns();
  const matches = round.matches();
  const strikes =
    matches === 0 ? 'No matches left' : `Strike a match (${matches} left)`;
  page.match.textContent = burns > 0 ? `Burns ${Math.ceil(burns)} s` : strikes;
  page.match.disabled = burns > 0 || matches === 0;
  if (round.isOver() && !isOver) {
    page.lasted.textContent = `It got you after ${clock(Math.max(0, round.lasts()))}`;
    page.over.hidden = false;
  }
  isOver = round.isOver();
  requestAnimationFrame(frame);
}

function fit(): void {
  const { width, height } = page.map.getBoundingClientRect();
  const dense = Math.min(2, devicePixelRatio);
  page.map.width = Math.round(width * dense);
  page.map.height = Math.round(height * dense);
  view.context.setTransform(dense, 0, 0, dense, 0, 0);
  view.width = width;
  view.height = height;
}

const sizes = new ResizeObserver(fit);
sizes.observe(page.map);

/** Whether a key pressed on `target` is that control's own. */
const isTaken = (target: EventTarget | null): boolean =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLSelectElement ||
  target instanceof HTMLButtonElement;

addEventListener('keydown', (event) => {
  if (isTaken(event.target)) return;
  if (event.code === 'Space') {
    event.preventDefault();
    round.strike();
  } else if (event.code === 'Enter' && round.isOver()) begin();
  else if (event.code in WAYS || event.code.startsWith('Shift')) {
    event.preventDefault();
    held.add(event.code);
  }
});
addEventListener('keyup', ({ code }) => {
  held.delete(code);
});
addEventListener('blur', () => {
  held.clear();
  pointed = null;
});

const fromMiddle = ({ offsetX, offsetY }: PointerEvent) => ({
  x: offsetX - view.width / 2,
  y: offsetY - view.height / 2,
});
page.map.addEventListener('pointerdown', (event) => {
  // Any other button opens the browser's menu, which swallows its release.
  if (event.button !== 0 || event.ctrlKey) return;
  page.map.setPointerCapture(event.pointerId);
  pointed = fromMiddle(event);
});
page.map.addEventListener('pointermove', (event) => {
  const at = fromMiddle(event);
  if (event.pointerType === 'mouse')
    looks = page.looks.checked ? Math.atan2(at.y, at.x) : null;
  if (pointed !== null) pointed = event.buttons === 0 ? null : at;
});
page.map.addEventListener('pointerleave', () => {
  looks = null;
});
const letGo = (): void => {
  pointed = null;
};
page.map.addEventListener('pointerup', letGo);
page.map.addEventListener('pointercancel', letGo);
page.map.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    view.across = Math.min(
      24,
      Math.max(4, view.across * Math.exp(event.deltaY / 600)),
    );
  },
  { passive: false },
);

page.run.addEventListener('click', () => {
  isRunning = !isRunning;
  page.run.setAttribute('aria-pressed', String(isRunning));
  page.map.focus({ preventScroll: true });
});
page.match.addEventListener('click', () => {
  round.strike();
  page.map.focus({ preventScroll: true });
});
page.again.addEventListener('click', begin);
for (const rule of [page.hides, page.comes])
  rule.addEventListener('change', begin);
page.many.addEventListener('input', () => {
  page.manyIs.textContent = page.many.value;
});
page.many.addEventListener('change', () => {
  newTallies();
  begin();
});
page.floor.addEventListener('change', () => {
  home = somewhere();
  begin();
});
page.another.addEventListener('click', () => {
  home = somewhere();
  begin();
});
page.own.addEventListener('change', () => {
  home = somewhere();
  begin();
});
page.apart.addEventListener('change', () => {
  newTallies();
  begin();
});
page.matches.addEventListener('input', () => {
  page.matchesAre.textContent = page.matches.value;
});
page.matches.addEventListener('change', begin);
page.looks.addEventListener('change', () => {
  looks = null;
});

fit();
tell();
requestAnimationFrame(frame);
