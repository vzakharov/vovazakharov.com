/**
 * A round written down as a short text: its start, and what its player did,
 * each change of it with the ticks since the last one.
 */
import { z } from 'zod';

import { isRoom, PORTALS, roomAt, roomKey } from '@/cube/entities/world';

import { IDLE, type Input } from './input';
import type { Moment, Start } from './round';

/** What the player did from a tick on, till the next change. A match is struck at that tick alone. */
type Change = { onTick: number; input: Input };

/** A whole round: how it began, how many ticks its player stood in wait before they started, what they did, how many ticks it went on for, the wait among them, and the `fingerprintOf` where it ended. */
export type Take = Start & {
  waited: number;
  changes: readonly Change[];
  tickCount: number;
  ended: number;
};

/** The most of either a page lets one ask for. */
export const MOST = { pack: 10, matches: 20 } as const;

/** Where everybody is at a moment, down to the room, as one number. */
export function fingerprintOf({ pose, lives, diedAt }: Moment): number {
  const rooms = [
    roomKey(pose),
    ...lives.map(({ id, plan }) => `${id}:${plan.course.room}`),
    String(diedAt !== null),
  ];
  let hash = 0x81_1c_9d_c5;
  for (const letter of rooms.join(' '))
    hash = Math.imul(hash ^ (letter.codePointAt(0) ?? 0), 0x01_00_01_93);
  return hash >>> 0;
}

const LETTERS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const NAME = 'hs2';

/** What a change holds, a bit each. A way follows in a letter of its own, `go` before `look`. */
const HAS = {
  go: 1,
  stops: 2,
  run: 4,
  look: 8,
  looksAhead: 16,
  strikes: 32,
} as const;

/** `count` in letters of five bits, the least first, every one but the last marked by the sixth. */
function counted(count: number): string {
  const letter = LETTERS.charAt((count % 32) + (count >= 32 ? 32 : 0));
  return count < 32 ? letter : letter + counted(Math.floor(count / 32));
}

/** One change as `is` follows on `was`. */
function changed(was: Input, is: Input): string {
  const isGo = is.go !== was.go;
  const isLook = is.look !== was.look;
  const bits = [
    isGo && (is.go === null ? HAS.stops : HAS.go),
    is.isRunning !== was.isRunning && HAS.run,
    isLook && (is.look === null ? HAS.looksAhead : HAS.look),
    is.strikes && HAS.strikes,
  ].reduce<number>((sum, bit) => sum + Number(bit), 0);
  const ways = [isGo ? is.go : null, isLook ? is.look : null];
  return [bits, ...ways.filter((way) => way !== null)]
    .map((value) => LETTERS.charAt(value))
    .join('');
}

export function written(take: Take): string {
  const { home, rules, seed, movesFrom, waited } = take;
  const { changes, tickCount, ended } = take;
  const { pack, matchbox, isHiding, isApart, isOwned } = rules;
  let [was, at] = [IDLE, 0];
  const done = changes.map(({ onTick, input }) => {
    const text = counted(onTick - at) + changed(was, input);
    [was, at] = [input, onTick];
    return text;
  });
  return [
    NAME,
    roomKey(home),
    pack,
    matchbox,
    [isHiding, isApart, isOwned].map(Number).join(''),
    ...[seed, movesFrom, waited, tickCount, ended].map((number) =>
      number.toString(36),
    ),
    done.join(''),
  ].join('.');
}

const NUMBER = z
  .string()
  .regex(/^[\da-z]{1,10}$/)
  .transform((text) => Number.parseInt(text, 36));

const HOME = z
  .string()
  .regex(/^\d{1,2}(\/\d{1,20}){2}$/)
  .transform((key) => roomAt(key))
  .refine(
    ({ n, x, y }) => n >= PORTALS.first && n <= PORTALS.last && isRoom(n, x, y),
  );

const HEADER = z.tuple([
  z.literal(NAME),
  HOME,
  z.coerce.number().int().min(1).max(MOST.pack),
  z.coerce.number().int().min(0).max(MOST.matches),
  z.string().regex(/^[01]{3}$/),
  NUMBER,
  NUMBER,
  NUMBER,
  NUMBER,
  NUMBER,
  z.string().regex(/^[\w-]*$/),
]);

/** Reads `text`'s letters one after another; null once it has run out of them. */
function letters(text: string): () => number | null {
  let at = 0;
  return () => {
    const letter = text.charAt(at);
    at += 1;
    return letter === '' ? null : LETTERS.indexOf(letter);
  };
}

const has = (bits: number, bit: number): boolean => (bits & bit) !== 0;

/** The changes `text` holds, null where it breaks off in the middle of one. */
function changesIn(text: string): Change[] | null {
  const next = letters(text);
  const changes: Change[] = [];
  let [tick, input] = [0, IDLE];
  for (let first = next(); first !== null; first = next()) {
    let [letter, worth]: [number | null, number] = [first, 1];
    while (letter !== null && letter >= 32) {
      tick += (letter - 32) * worth;
      worth *= 32;
      letter = next();
    }
    const bits = next();
    if (letter === null || bits === null) return null;
    tick += letter * worth;
    const go = has(bits, HAS.go) ? next() : input.go;
    const look = has(bits, HAS.look) ? next() : input.look;
    if (
      (has(bits, HAS.go) && go === null) ||
      (has(bits, HAS.look) && look === null)
    )
      return null;
    input = {
      go: has(bits, HAS.stops) ? null : go,
      look: has(bits, HAS.looksAhead) ? null : look,
      isRunning: input.isRunning !== has(bits, HAS.run),
      strikes: has(bits, HAS.strikes),
    };
    changes.push({ onTick: tick, input });
  }
  return changes;
}

/** The round `text` holds, null where it holds none. A message it was sent in may have broken its lines. */
export function readTake(text: string): Take | null {
  const header = HEADER.safeParse(text.replaceAll(/\s/g, '').split('.'));
  if (!header.success) return null;
  const [
    ,
    home,
    pack,
    matchbox,
    flags,
    seed,
    movesFrom,
    waited,
    tickCount,
    ended,
    done,
  ] = header.data;
  const changes = changesIn(done);
  if (changes === null) return null;
  if (Math.max(waited, changes.at(-1)?.onTick ?? 0) > tickCount) return null;
  const [isHiding, isApart, isOwned] = [0, 1, 2].map(
    (at) => flags.charAt(at) === '1',
  );
  const rules = {
    pack,
    matchbox,
    isHiding: isHiding === true,
    isApart: isApart === true,
    isOwned: isOwned === true,
  };
  return {
    home,
    rules,
    seed,
    movesFrom,
    waited,
    changes,
    tickCount,
    ended,
  };
}

const isSame = (a: Input, b: Input): boolean =>
  !b.strikes &&
  a.go === b.go &&
  a.look === b.look &&
  a.isRunning === b.isRunning;

/** Keeps what is done in the round from `start`, tick by tick, till its player dies. */
export function recorder(start: Start) {
  const changes: Change[] = [];
  let ticks = 0;
  let waited: number | null = null;
  let last = IDLE;
  return {
    /** The player, who has stood till now, starts. */
    starts: (): void => {
      waited = ticks;
    },
    /** How many ticks the player has stood in wait. */
    waited: (): number => waited ?? ticks,
    /** The player did `input` at the next tick. */
    did: (input: Input): void => {
      ticks += 1;
      if (isSame(last, input)) return;
      changes.push({ onTick: ticks, input });
      last = input;
    },
    /** The round so far, which stands at `moment`. */
    take: (moment: Moment): Take => ({
      ...start,
      waited: waited ?? ticks,
      changes: [...changes],
      tickCount: ticks,
      ended: fingerprintOf(moment),
    }),
  };
}

/** What was done at each tick of `changes` in turn, from the first on. */
export function playedBack(changes: readonly Change[]): () => Input {
  let [tick, at, input] = [0, 0, IDLE];
  return () => {
    tick += 1;
    const next = changes[at];
    if (next?.onTick === tick) {
      at += 1;
      ({ input } = next);
      return input;
    }
    return { ...input, strikes: false };
  };
}
