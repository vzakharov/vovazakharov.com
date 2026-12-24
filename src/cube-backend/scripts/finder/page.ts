/** The finder's page: a button that has a worker look for a room, then that room and its clock. */
import './page.css';

import { asError } from '@/kernel/shared/lib/error-class';

import { type Found, openable, roomsAt } from './address';
import type { Asked, Word } from './protocol';
import type { Looked } from './search';

const GAME = 'https://preview.vovazakharov.com/cube#';

/** Milliseconds a search may take, and how much longer it is waited for before it is stopped. */
const SEARCH = { lastsMs: 20_000, graceMs: 2000 } as const;
/** Seconds one needs at the least to open a room, take its find and light a match. */
const NEEDS = 35;
/** The first seconds of the wait for a portal to lead to the showers that are not worth a word. */
const SOON = 20;

/** Where the addresses opened from this browser are kept, and how many. */
const OPENED = { key: 'fires-used', most: 200 } as const;

function byId<Kind extends HTMLElement>(
  id: string,
  kind: new () => Kind,
): Kind {
  const element = document.querySelector(`#${id}`);
  if (!(element instanceof kind)) throw new Error(`No #${id} on the page`);
  return element;
}

const page = {
  find: byId('find', HTMLButtonElement),
  again: byId('again', HTMLButtonElement),
  go: byId('go', HTMLAnchorElement),
  left: byId('left', HTMLElement),
  looked: byId('looked', HTMLElement),
  bar: byId('bar', HTMLProgressElement),
  lies: byId('lies', HTMLElement),
  runs: byId('runs', HTMLElement),
  cost: byId('cost', HTMLElement),
  give: byId('give', HTMLElement),
  copy: byId('copy', HTMLButtonElement),
};
const usual = {
  lies: page.lies.textContent,
  runs: page.runs.textContent,
  cost: page.cost.textContent,
  copy: page.copy.textContent,
};

function openedBefore(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(OPENED.key) ?? '[]');
    return Array.isArray(kept)
      ? kept.filter((address) => typeof address === 'string')
      : [];
  } catch {
    // A frame with no storage forgets what was opened with the page.
    return [];
  }
}

const opened = new Set(openedBefore());

function keepOpened(address: string): void {
  opened.add(address);
  try {
    const kept = [...opened].slice(-OPENED.most);
    localStorage.setItem(OPENED.key, JSON.stringify(kept));
  } catch {
    // As above: `opened` still holds it until the page is closed.
  }
}

const count = (much: number, one: string, many = `${one}s`): string =>
  `${much.toLocaleString('en')} ${much === 1 ? one : many}`;

const clockAt = (at: number): string =>
  new Date(1000 * at).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

const span = (seconds: number): string =>
  seconds >= 60
    ? `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')} s`
    : `${seconds} s`;

const epochNow = (): number => Math.floor(Date.now() / 1000);

let room: Found | null = null;
/** The search going on, in a worker of its own, and when it `began`, in milliseconds since the epoch. */
let search: { worker: Worker; began: number } | null = null;

/** Puts up what goes with `room`, or, with none, the button to look for one and `line` on how it stands. */
function show(line: string): void {
  const isLooking = search !== null;
  page.find.hidden = room !== null;
  page.find.disabled = isLooking;
  page.find.textContent = isLooking ? 'Looking for a room' : 'Find a room';
  page.go.hidden = room === null;
  page.again.hidden = room === null;
  page.bar.hidden = !isLooking;
  page.looked.textContent = '';
  page.left.textContent = line;
  if (room === null) {
    page.lies.textContent = usual.lies;
    page.runs.textContent = usual.runs;
    page.cost.textContent = usual.cost;
    return;
  }
  const { address, as, matches, cubles, run } = room;
  page.go.href = GAME + address;
  page.go.textContent = `Open this room on floor ${room.room.n}`;
  page.lies.textContent =
    as === 'matchbox'
      ? `Takes the find. In this room it is a matchbox with ${count(matches, 'match', 'matches')} in it, in front of you, a little lower.`
      : `Takes the find. In this room it is ${count(matches, 'loose match', 'loose matches')}, in front of you, a little lower. ${matches === 1 ? 'It needs' : 'They need'} a matchbox of yours to go into: without one, find another room.`;
  page.runs.textContent = `Runs. It flails where it stands for a few seconds, then goes as fast as you do with Shift, so stay close: about ${Math.round(run.portal)} seconds from the match it is through a portal, and ${Math.round(run.water)} more bring it under a shower on 13. Once it is out, it comes for you.`;
  page.cost.textContent = `${count(cubles, 'cuble')} in this room`;
}

const progressOf = ({ rooms, mannequins, finds }: Looked): string =>
  `${count(rooms, 'room')} looked into, ${mannequins.toLocaleString('en')} with a mannequin, ${finds.toLocaleString('en')} of them with a match.`;

/** The search's code, which the build leaves on the page as text. */
const searchUrl = URL.createObjectURL(
  new Blob([byId('search', HTMLScriptElement).text], {
    type: 'text/javascript',
  }),
);

/** Keeps the clock of `room`, and takes it down when it is too late to go there. */
function countDown(): void {
  if (room === null) return;
  const { from, to } = room;
  const now = epochNow();
  if (to - now < NEEDS) {
    room = null;
    show('It is too late for that room now. Find another.');
    return;
  }
  const wait = from - now;
  const early =
    wait > SOON
      ? ` Not in the next ${wait} seconds, though: the portal still leads elsewhere.`
      : '';
  page.left.textContent = `Light it by ${clockAt(to)}: ${span(to - now)} left.${early}`;
}

const NOTHING = `Nothing in ${SEARCH.lastsMs / 1000} seconds this time: no room it looked into will do right now. Try again, the portals change every minute.`;

/** Stops the search and puts up the room it `found`, or `line` on why there is none. */
function over(found: Found | null, line: string): void {
  search?.worker.terminate();
  search = null;
  room = found;
  show(line);
  countDown();
  if (room !== null) page.go.focus();
}

function broke(why: string): void {
  over(null, `The search broke: ${why}`);
}

/** Puts up the word of the search in `worker`, unless that is over. */
async function heard(worker: Worker, word: Word): Promise<void> {
  if ('failed' in word) throw new Error(word.failed);
  if ('looked' in word) {
    page.looked.textContent = progressOf(word.looked);
    return;
  }
  const found = await openable(word.found);
  if (search?.worker === worker) over(found, NOTHING);
}

/** Asks `worker` for a room, once it is known which to pass over. */
async function ask(worker: Worker): Promise<void> {
  const { lastsMs } = SEARCH;
  const asked: Asked = { passed: await roomsAt([...opened]), lastsMs };
  worker.postMessage(asked, []);
}

/** A worker with the search's code; null, and the page says so, where the browser refuses one. */
function started(): Worker | null {
  try {
    return new Worker(searchUrl);
  } catch (error) {
    broke(asError(error).message);
    return null;
  }
}

function look(): void {
  if (search !== null) return;
  const worker = started();
  if (worker === null) return;
  const failed = (error: unknown): void => {
    if (search?.worker === worker) broke(asError(error).message);
  };
  worker.addEventListener('message', ({ data }: MessageEvent<Word>) => {
    heard(worker, data).catch(failed);
  });
  worker.addEventListener('error', ({ message }) => {
    broke(message || 'its worker did not start');
  });
  room = null;
  search = { worker, began: Date.now() };
  show('');
  ask(worker).catch(failed);
}

/** Moves the clock on: the search's, which is stopped where it is late, or the room's. */
function tick(): void {
  if (search === null) {
    countDown();
    return;
  }
  const { lastsMs, graceMs } = SEARCH;
  const lasted = Date.now() - search.began;
  page.bar.value = lasted / lastsMs;
  if (lasted > lastsMs + graceMs) over(null, NOTHING);
}

const copyCommand = async (): Promise<void> =>
  navigator.clipboard.writeText(page.give.textContent);

/** Has the button say how the copying went, for a while. */
function answerCopy(line: string): void {
  page.copy.textContent = line;
  setTimeout(() => {
    page.copy.textContent = usual.copy;
  }, 2500);
}

page.find.addEventListener('click', look);
page.again.addEventListener('click', () => {
  // Whoever turns a room down is not sent back to it.
  if (room !== null) opened.add(room.address);
  look();
});
page.go.addEventListener('click', () => {
  if (room !== null) keepOpened(room.address);
});
page.copy.addEventListener('click', () => {
  copyCommand().then(
    () => {
      answerCopy('Copied');
    },
    () => {
      answerCopy('Select it above and copy');
    },
  );
});
setInterval(tick, 200);
