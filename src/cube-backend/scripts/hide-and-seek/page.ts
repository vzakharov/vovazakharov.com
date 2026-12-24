/** The page: its map, its dials, and what is counted of the rounds played on it. */
import { type Room, roomNumber } from '@/cube/entities/world';

import { type Game, gameOn, type Playing, type Told } from './game';
import { homeOn, HUNTED_FLOORS } from './home';
import { readTake, written } from './record';
import type { Start } from './round';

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
  hands: byId('hands', HTMLElement),
  player: byId('player', HTMLElement),
  pause: byId('pause', HTMLButtonElement),
  at: byId('at', HTMLInputElement),
  atIs: byId('at-is', HTMLOutputElement),
  leave: byId('leave', HTMLButtonElement),
  untrue: byId('untrue', HTMLElement),
  round: byId('round', HTMLTextAreaElement),
  copy: byId('copy', HTMLButtonElement),
  replay: byId('replay', HTMLButtonElement),
  said: byId('said', HTMLElement),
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
let isRunning = false;

const startOf = (): Start => ({
  home,
  rules: {
    pack: Number(page.many.value),
    isHiding: page.hides.checked,
    isApart: page.apart.checked,
    isOwned: page.own.checked,
    matchbox: Number(page.matches.value),
  },
  seed: Math.floor(Math.random() * 2 ** 31),
  begunAt: Date.now(),
});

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

function tellPlaying(playing: Playing | null): void {
  page.player.hidden = playing === null;
  page.hands.hidden = playing !== null;
  if (playing === null) return;
  const { passed, read, whole, isPaused, isTrue } = playing;
  page.pause.textContent = isPaused ? 'Play' : 'Pause';
  page.pause.dataset['paused'] = String(isPaused);
  page.at.max = String(whole);
  page.at.value = String(passed);
  page.atIs.textContent =
    read < whole && passed >= read
      ? `Reading on, ${clock(read)} of ${clock(whole)}`
      : `${clock(passed)} of ${clock(whole)}`;
  page.untrue.hidden = isTrue;
}

function told(is: Told): void {
  const { inSight, coming, waiting, elsewhere, burns, matchesLeft, playing } =
    is;
  const { room, lastedFor, isCaught } = is;
  page.inSight.textContent = String(inSight);
  page.hiding.textContent = [
    `${coming} coming for you`,
    ...(waiting === 0 ? [] : [`${waiting} waiting`]),
    ...(elsewhere === 0 ? [] : [`${elsewhere} on another floor`]),
  ].join(', ');
  page.here.textContent = named(room);
  const strikes =
    matchesLeft === 0
      ? 'No matches left'
      : `Strike a match (${matchesLeft} left)`;
  page.match.textContent = burns > 0 ? `Burns ${Math.ceil(burns)} s` : strikes;
  page.match.disabled = burns > 0 || matchesLeft === 0;
  page.lasted.textContent = `It got you after ${clock(lastedFor)}`;
  page.over.hidden = !isCaught || playing !== null;
  tellPlaying(playing);
  if (playing !== null || isCaught) return;
  const tally = tallies[ruleOf()];
  tally.looks += 1;
  if (inSight > 1) tally.two += 1;
  tell();
}

const switches = () => ({
  showsAll: page.all.checked,
  walks: page.walks.checked,
  looksAtMouse: page.looks.checked,
  isRunning,
});

const game: Game = gameOn(page.map, switches(), {
  onTold: told,
  onTakenOver: () => {
    page.walks.checked = false;
    game.switched(switches());
  },
  onAgain: () => {
    if (!page.over.hidden) begin();
  },
});

/** Does `work`, which holds the page up for a second or so, once the page has said that they are on their way. */
function waited(work: () => void): void {
  page.wait.hidden = false;
  page.over.hidden = true;
  requestAnimationFrame(() => {
    setTimeout(() => {
      work();
      page.wait.hidden = true;
      page.map.focus({ preventScroll: true });
    });
  });
}

function begin(): void {
  page.manyIs.textContent = page.many.value;
  page.matchesAre.textContent = page.matches.value;
  page.apart.disabled = !page.hides.checked;
  page.where.textContent = `Started in ${named(home).toLowerCase()}`;
  waited(() => {
    game.begin(startOf());
  });
}

function newTallies(): void {
  for (const tally of Object.values(tallies)) {
    tally.looks = 0;
    tally.two = 0;
  }
}

page.run.addEventListener('click', () => {
  isRunning = !isRunning;
  page.run.setAttribute('aria-pressed', String(isRunning));
  game.switched(switches());
  page.map.focus({ preventScroll: true });
});
page.match.addEventListener('click', () => {
  game.strike();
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
for (const box of [page.all, page.walks, page.looks])
  box.addEventListener('change', () => {
    game.switched(switches());
  });
page.pause.addEventListener('click', () => {
  game.pause(page.pause.dataset['paused'] !== 'true');
});
page.at.addEventListener('input', () => {
  game.pause(true);
  game.goTo(Number(page.at.value));
});
page.leave.addEventListener('click', begin);

const answer = (what: string): void => {
  page.said.textContent = what;
};

page.copy.addEventListener('click', () => {
  const take = game.take();
  if (take === null) return;
  // It stays in the box, to be copied by hand where the clipboard is refused.
  page.round.value = written(take);
  page.round.select();
  navigator.clipboard.writeText(page.round.value).then(
    () => {
      answer('Copied');
    },
    () => {
      answer('Copy it out of the box');
    },
  );
});
page.replay.addEventListener('click', () => {
  const take = readTake(page.round.value);
  answer(take === null ? 'That is not a whole round' : '');
  if (take === null) return;
  waited(() => {
    game.replay(take);
  });
});

tell();
begin();
