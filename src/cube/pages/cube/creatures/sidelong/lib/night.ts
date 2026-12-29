import { pick } from '@/kernel/shared/lib/collections';

import { lerp } from '@/scene/shared/lib/ease';

import { pathHash, roll, type Rolled, rollWith } from '@/dice/shared/roll';

import { nearestTurn } from '@/cube/shared/lib/turn';

import type { NightScene } from '../../scene';
import { crownFirst, type Stance, type Track, track } from './ground';

/** What it goes about, besides going from one to the next. */
const ERRANDS = ['wall', 'mirror', 'shut-door', 'mop', 'knot'] as const;
type Errand = (typeof ERRANDS)[number];

const Rolls = roll.struct({
  sidelong: roll.over(
    roll.key({ night: roll.int }),
    roll.struct({
      /** How far into its night it gets the knot undone. */
      undoes: roll.uniform(0.45, 0.7),
      errand: roll.over(
        roll.key({ nth: roll.int }),
        roll.struct({
          kind: roll.uniform(0, 1),
          lasts: roll.uniform(0, 1),
          part: roll.over(roll.key({ i: roll.int }), roll.uniform(0, 1)),
        }),
      ),
    }),
  ),
});

/** What it does standing in one place. */
export type Doing =
  | 'gaze'
  | 'tap'
  | 'doze'
  | 'drowse'
  | 'mirror'
  | 'shut-door'
  | 'mop'
  | 'knot'
  | 'undo'
  | 'admire'
  | 'retie'
  | 'linger';

/** A stretch of its night, in seconds since that began. */
type Timed = { beginsAt: number; spans: number };
type Standing = { stood: Stance; doing: Doing; luck: number };
type Going = { track: Track };

export type Beat = Timed & {
  /** Whether its neck is up out of the sack, and whether it has been tonight. */
  isUp: boolean;
  isContent: boolean;
} & (Standing | Going);

/** Where in its stall it lands from the wall, and springs back up from, its face to the north. */
export const LANDING: Stance = { east: 0.25, south: 0.522, yaw: -Math.PI / 2 };

/** Before its stall, on the open floor, standing as it does in it. */
const BEFORE_STALL: Stance = { ...LANDING, east: 0.45 };

/** Where on the north wall it stands out: how far north of the wall's foot is how high. */
const UP_THE_WALL = -0.278;
const WALL_FOOT = { east: 0.71, south: 0.27 };

/** Where each errand on the floor is done, and which way it faces there. */
const PLACES = {
  mirror: { east: 0.795, south: 0.42, yaw: 0.3 },
  'shut-door': { east: 0.482, south: 0.205, yaw: Math.PI },
  mop: { east: 0.25, south: 0.745, yaw: Math.PI },
  knot: { east: 0.62, south: 0.6, yaw: Math.PI / 2 },
} as const satisfies Record<string, Stance>;

/** How fast it goes, in room sides a second, and how far a foot goes from one step to the next. */
const SPEED = 0.05;
export const STEP_LONG = 0.06;

/** How much farther than the way its feet go, half of it before it moves off and half once it is there. */
export const MARKING = 1.5 * STEP_LONG;

/** Seconds a walk takes to get going, and to stop. */
export const EASES = 0.7;

const lastsOf = ({ footage: long }: Track): number =>
  (long + MARKING) / SPEED + EASES;

/** West of this, past the end of the stalls, it goes in and out of by one way: from the open floor straight west. */
const NOOK = { east: 0.4, from: 0.45 };

/** The stances on the way to `to`: about, across the floor crown first, and round to how it stands there. */
function wayTo(from: Stance, to: Stance): Stance[] {
  const nook = [from, to].find(({ east }) => east < NOOK.east);
  const stops = nook === undefined ? [to] : [{ ...nook, east: NOOK.from }, to];
  const way: Stance[] = [];
  let at = from;
  for (const stop of stops) {
    const yaw = crownFirst(at, stop);
    way.push({ ...at, yaw }, { ...stop, yaw });
    at = { ...stop, yaw };
  }
  return [...way, { ...to, yaw: nearestTurn(at.yaw, to.yaw) }];
}

type Script = { beats: Beat[]; at: Stance; doneBy: number };

/** `script` with one more stretch. */
const going = (
  script: Script,
  stances: readonly Stance[],
  isUp = false,
): Script => {
  const way = track([script.at, ...stances]);
  const at = stances.at(-1);
  if (at === undefined || way.footage === 0) return script;
  const lasts = lastsOf(way);
  return {
    beats: [
      ...script.beats,
      {
        beginsAt: script.doneBy,
        spans: lasts,
        track: way,
        isUp,
        isContent: false,
      },
    ],
    at,
    doneBy: script.doneBy + lasts,
  };
};

const staying = (
  { beats, at, doneBy: clock }: Script,
  doing: Doing,
  lasts: number,
  chance = 0,
  isUp = false,
): Script => ({
  beats: [
    ...beats,
    {
      beginsAt: clock,
      spans: lasts,
      stood: at,
      doing,
      luck: chance,
      isUp,
      isContent: false,
    },
  ],
  at,
  doneBy: clock + lasts,
});

/** Across the open floor to `to`; what stands by the north wall it goes round. */
const crossing = (script: Script, to: Stance, isUp = false): Script =>
  going(script, wayTo(script.at, to), isUp);

/** What it does up there. */
const LOOKS = ['gaze', 'tap', 'doze'] as const satisfies readonly Doing[];

/** What is rolled for one errand. */
type Chances = ReturnType<
  ReturnType<Rolled<typeof Rolls>['sidelong']['at']>['errand']['at']
>;

/** Up the wall, a few looks at the world from there, each a stroll from the last, and down again backwards. */
function upTheWall(script: Script, { lasts, part }: Chances): Script {
  const foot = { ...WALL_FOOT, yaw: 0 };
  let now = crossing(script, foot);
  const yaw = nearestTurn(now.at.yaw, 0);
  now = going(now, [{ ...foot, yaw, south: UP_THE_WALL }]);
  const looks = 2 + Math.floor(3 * lasts);
  let look = 0;
  for (let i = 0; i < looks; i += 1) {
    const chance = part.at({ i });
    // Never the same twice running, and a look round first more often than not.
    look =
      i === 0 ? Math.floor(1.8 * chance) : look + 1 + Math.floor(2 * chance);
    const doing = LOOKS[look % LOOKS.length] ?? 'gaze';
    now = staying(now, doing, 18 + 22 * part.at({ i: 10 + i }), chance);
    const isLast = i === looks - 1;
    const east = isLast ? foot.east : 0.58 + 0.13 * part.at({ i: 20 + i });
    if (Math.abs(east - now.at.east) > 0.02) {
      now = going(now, [{ east, south: UP_THE_WALL, yaw }]);
    }
  }
  return going(now, [{ ...foot, yaw }]);
}

/** The hour of its night: the knot comes undone, and it carries its head upright to the mirrors and back. */
function standingUp(script: Script): Script {
  const untied = staying(crossing(script, PLACES.knot), 'undo', 26);
  const seen = staying(
    crossing(untied, PLACES.mirror, true),
    'admire',
    54,
    0,
    true,
  );
  return staying(crossing(seen, PLACES.knot, true), 'retie', 18);
}

const LASTING: Readonly<Record<Exclude<Errand, 'wall'>, [number, number]>> = {
  mirror: [34, 20],
  'shut-door': [26, 14],
  mop: [28, 18],
  knot: [22, 12],
};

function errand(script: Script, kind: Errand, chances: Chances): Script {
  if (kind === 'wall') return upTheWall(script, chances);
  const [least, more] = LASTING[kind];
  return staying(
    crossing(script, PLACES[kind]),
    kind,
    least + more * chances.lasts,
    chances.part.at({ i: 0 }),
  );
}

/** To before its stall, its crown to it. */
const home = (script: Script): Script => crossing(script, BEFORE_STALL);

const inFromOutside = track([BEFORE_STALL, LANDING]);

/** What it goes and does next, by a `chance`, `last` being what it has just done. */
function nextErrand(
  last: Errand | null,
  hasStood: boolean,
  chance: number,
): Errand {
  // Its first way out of the stall is always to the wall.
  if (last === null && !hasStood) return 'wall';
  const choices = ERRANDS.filter(
    // Once it has had the knot undone it leaves that alone.
    (kind) => kind !== last && (kind !== 'knot' || !hasStood),
  );
  // The wall draws it twice as much as anything else.
  const drawn = [...choices, ...choices.filter((kind) => kind === 'wall')];
  return drawn[Math.floor(chance * drawn.length)] ?? 'wall';
}

/**
 * All it does in a night between landing in its stall at `from` and springing
 * back up from there at `to`, one stretch after another without a gap.
 */
export function nightOf(
  { night, setting: { grain } }: NightScene,
  from: number,
  to: number,
): Beat[] {
  const { undoes, errand: errands } = rollWith(
    Rolls,
    pathHash(String(grain)),
  ).sidelong.at({ night });
  const undoneBy = lerp(from, to, undoes);
  const inBy = to - lastsOf(inFromOutside);
  let script = going({ beats: [], at: LANDING, doneBy: from }, [BEFORE_STALL]);
  let last: Errand | null = null;
  /** The stretch it has stood its head up by, once it has. */
  let stood: number | null = null;
  for (let nth = 0; ; nth += 1) {
    const chances = errands.at({ nth });
    const isDue = stood === null && script.doneBy > undoneBy;
    const kind = nextErrand(last, stood !== null, chances.kind);
    const next = isDue ? standingUp(script) : errand(script, kind, chances);
    if (home(next).doneBy > inBy) break;
    script = next;
    if (isDue) stood = script.beats.length;
    last = isDue ? 'knot' : kind;
  }
  const back = home(script);
  const spare = inBy - back.doneBy;
  // Whatever is left it sleeps through at its own door.
  const rested =
    spare > 0 ? staying(back, spare > 20 ? 'drowse' : 'linger', spare) : back;
  const { beats } = going(rested, [{ ...LANDING, ...pick(rested.at, 'yaw') }]);
  return beats.map((beat, nth) => ({
    ...beat,
    isContent: stood !== null && nth >= stood,
  }));
}
