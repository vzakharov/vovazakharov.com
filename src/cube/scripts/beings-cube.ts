/**
 * Shoots a mannequin set alight in the rooms of `/cube` on the dev server,
 * through every state it goes through, a run's and a walk's phases side by
 * side, the shower it is put out under, and a player holding up a match.
 *
 *   pnpm beings:cube                       # frames to tmp/cube/beings/
 *   pnpm beings:cube --only face,run       # those whose names hold one of these
 *   pnpm beings:cube --small               # at half the size, four times as fast
 *   pnpm beings:cube --out <dir>           # frames there instead
 */

import path from 'node:path';

import type { Being } from '@/cube/shared/backend-protocol';
import {
  EYE_HEIGHT,
  HUNT_SPEED,
  RUN_SPEED,
  WALK_SPEED,
} from '@/cube/shared/lib/body';
import type { Pose, Room, Setting, Vec3 } from '@/cube/entities/world';
import {
  firelightOf,
  type Gait,
  IDLING,
  type Individual,
  SHOWER_FLOOR,
  showerIn,
  type Someone,
  someoneAt,
} from '@/cube/features/happenings';
import {
  glowOf,
  handsOf,
  type Player,
  standingAt,
} from '@/cube/features/player';

import {
  type SheetFrame,
  type Timed,
  VIEWPORT,
  withCubePage,
} from './lib/cube-page';
import { SEARCHED_FROM, settingsOn } from './lib/planted-rooms';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube/beings'),
);
const ONLY = flag('only')?.split(',') ?? [''];
const wanted = (what: string): boolean =>
  ONLY.some((part) => what.includes(part));

/** How many rooms a side a floor is searched over, at most. */
const SEARCHED = 32;

/** The first of `rooms` that `fits`. */
function firstOf<T>(rooms: Iterable<Setting>, fits: (at: Setting) => T | null) {
  for (const setting of rooms) {
    const found = fits(setting);
    if (found !== null) return { setting, found };
  }
  throw new Error('No room searched fits');
}

/** A room of floor `n` open to the west, where the eye stands, and shut behind the body. */
const stageOf = (n: number): Room =>
  firstOf(settingsOn(n, SEARCHED), ({ closed: [east, , west] }) =>
    east && !west ? true : null,
  ).setting.room;

/** An eye in `room` at `at`, `up` over its slab, looking at `target`. */
function eyeOn(
  room: Room,
  [u, v]: readonly [number, number],
  target: Vec3,
  up = EYE_HEIGHT,
): Pose {
  const [du, dv] = [target[0] - u, target[2] - v];
  return {
    ...room,
    u,
    v,
    eyeAbove: up,
    scale: 1,
    yaw: Math.atan2(dv, du),
    elevation: Math.atan2(target[1] - up, Math.hypot(du, dv)),
  };
}

/** A frame: the body in it, the instant, in milliseconds since the epoch, and the eye. */
type Shot = Timed & {
  someone: Someone;
  eye: Pose;
  /** Whether whoever looks holds a match alight. */
  byMatch?: boolean;
};

const NOW = SEARCHED_FROM * 1000;

/** `state`, `age` seconds into it at `NOW`. */
const aged = (state: Being['state'], age: number, seed = 1): Individual => ({
  state,
  seed,
  since: NOW - age * 1000,
});

const FRONT = { away: 0.5, aside: 0.12 } as const;

/** A body in the middle of floor `n`'s stage facing west, and an eye `from` it. */
function staged(
  what: string,
  n: number,
  gait: Gait,
  being: Individual | undefined,
  { away, aside }: Record<'away' | 'aside', number> = FRONT,
  looksAt = 0.24,
): Shot {
  const room = stageOf(n);
  const feet: Vec3 = [0.62, 0, 0.5];
  const at = [feet[0] - away, feet[2] + aside] as const;
  return {
    what,
    instant: NOW,
    eye: eyeOn(room, at, [feet[0], looksAt, feet[2]]),
    someone: {
      room,
      feet,
      yaw: Math.PI,
      scale: 1,
      going: gait,
      being,
      watches: [at[0], EYE_HEIGHT, at[1]],
    },
  };
}

const RUN: Gait = { footfalls: 0.7, swiftness: RUN_SPEED };
const HUNT: Gait = { footfalls: 0.1, swiftness: HUNT_SPEED };
const SIDE = { away: 0.02, aside: 0.46 } as const;
const [SERVICE, GARAGE, ATTIC] = [6, 7, 43];

/** `shot` of a player who struck a match `ago` seconds before it. */
const matched = (shot: Shot, ago = 4): Shot => ({
  ...shot,
  someone: { ...shot.someone, struck: shot.instant - 1000 * ago },
});

/** A shower running, a while in, and the eye on it. */
const showering = firstOf(settingsOn(SHOWER_FLOOR, SEARCHED), (setting) => {
  for (let at = SEARCHED_FROM; at < SEARCHED_FROM + 6 * 3600; at += 60) {
    const running = showerIn(setting, SHOWER_FLOOR, at);
    if (running !== null && running.until > at + 40) {
      return { at: at + 5, ...running };
    }
  }
  return null;
});

function underShower(what: string, age: number, near = 1): Shot {
  const { found, setting } = showering;
  const { foot } = found;
  const { room } = setting;
  const instant = found.at * 1000;
  const [inward, along] = [0.5 - foot[0], 0.5 - foot[2]];
  const wallwards = Math.hypot(inward, along);
  const yaw = Math.atan2(along, inward);
  const at = [
    foot[0] + (0.52 * near * inward) / wallwards - (0.2 * along) / wallwards,
    foot[2] + (0.52 * near * along) / wallwards + (0.2 * inward) / wallwards,
  ] as const;
  return {
    what,
    instant,
    eye: eyeOn(room, at, [foot[0], 0.23, foot[2]]),
    someone: {
      room,
      feet: foot,
      yaw,
      scale: 1,
      going: IDLING,
      being: { state: 'doused', since: instant - age * 1000, seed: 1 },
      watches: null,
    },
  };
}

const SHOTS: readonly Shot[] = [
  staged('lit-front', SERVICE, RUN, aged('lit', 6)),
  staged('lit-side', SERVICE, RUN, aged('lit', 6), SIDE),
  staged('lit-dark-front', GARAGE, RUN, aged('lit', 12)),
  staged('lit-dark-side', GARAGE, RUN, aged('lit', 12), SIDE),
  staged('player-run', SERVICE, RUN, undefined, SIDE),
  underShower('shower-doused-early', 2.5),
  underShower('shower-doused-late', 5),
  underShower('shower-charred', 12),
  staged('hunting-front', SERVICE, HUNT, aged('hunting', 9)),
  staged('hunting-side', SERVICE, HUNT, aged('hunting', 9), SIDE),
  staged('hunting-dark', GARAGE, HUNT, aged('hunting', 9)),
  staged('hunting-attic', ATTIC, HUNT, aged('hunting', 9)),
  staged('attic-lit', ATTIC, RUN, aged('lit', 2)),
  {
    ...staged('attic-lit-by-match', ATTIC, RUN, aged('lit', 2)),
    byMatch: true,
  },
  { ...staged('attic-by-match', ATTIC, IDLING, undefined), byMatch: true },
  ...[['lit', SERVICE] as const, ['dark', GARAGE] as const].flatMap(
    ([how, n]) => {
      const match = (
        what: string,
        from: Parameters<typeof staged>[4],
        gait = IDLING,
        ago?: number,
      ) =>
        matched(staged(`match-${how}-${what}`, n, gait, undefined, from), ago);
      return [
        match('front', FRONT),
        match('side', SIDE),
        match('behind', { away: -0.3, aside: 0.3 }),
        match('across', { away: 1.1, aside: 0.1 }),
        match('run', SIDE, RUN),
        match('out', FRONT, IDLING, 10.2),
      ];
    },
  ),
  // As the victim sees it come, in a lit room and in the dark.
  ...[0.7, 0.36, 0.26, 0.22, 0.18].flatMap((away) => {
    const from = { away, aside: 0.01 };
    const lunging = aged('lunging', 2);
    return [
      staged(`face-dark-${String(away)}`, GARAGE, HUNT, lunging, from, 0.31),
      staged(`face-lit-${String(away)}`, SERVICE, HUNT, lunging, from, 0.31),
    ];
  }),
];

/** Each of a gait's phases from the side, two steps in eight frames. */
const phases = (what: string, speed: number, being?: Being['state']) => ({
  what,
  shots: Array.from({ length: 8 }, (_, step) => {
    const shot = staged(
      what,
      SERVICE,
      { footfalls: step / 4, swiftness: speed },
      being && aged(being, 6),
      { away: 0.02, aside: 0.4 },
    );
    return { ...shot, instant: NOW + step * 60 };
  }),
});
/** Eight beings after their fires, from the front. */
const BURNS = {
  what: 'burns',
  shots: Array.from({ length: 8 }, (_, seed) =>
    staged('burns', SERVICE, HUNT, aged('hunting', 9, seed), FRONT, 0.2),
  ),
};
/** A match coming up as it is struck and, burnt out, going down. */
const RAISING = {
  what: 'match-raised',
  shots: [0.06, 0.12, 0.18, 0.3, 9.9, 10.3, 10.7, 10.9].map((ago) =>
    matched(staged('match-raised', SERVICE, IDLING, undefined), ago),
  ),
};
const SHEETS = [
  BURNS,
  RAISING,
  phases('phases-walk', WALK_SPEED),
  phases('phases-run', RUN_SPEED),
  phases('phases-lit', RUN_SPEED, 'lit'),
  phases('phases-flailing', 0, 'lit'),
  phases('phases-hunt', HUNT.swiftness, 'hunting'),
];

const seen = ({
  someone,
  instant,
  eye,
  byMatch = false,
}: Shot): SheetFrame['staged'] => {
  const light = firelightOf(someone, instant);
  const player: Player = {
    ...standingAt(eye),
    match: byMatch
      ? {
          box: '9/1/3',
          next: null,
          state: 'lit',
          stateFor: 2,
          caughtFor: 2,
          burnt: 0.3,
          flickedFor: null,
          handsUp: 1,
          away: false,
          isEager: false,
          viewing: null,
          guest: null,
        }
      : null,
  };
  return [
    eye,
    {
      moving: [...someoneAt(someone, instant), ...handsOf(player)],
      handLight: glowOf(player),
      fires: light === null ? [] : [light],
    },
  ];
};

await withCubePage(
  async ({ shoot, sheet, setClock }) => {
    await inTurn(
      SHOTS.filter(({ what }) => wanted(what)),
      async (shot) => {
        await setClock(shot.instant);
        await shoot(path.join(FRAMES, `${shot.what}.png`), ...seen(shot));
      },
    );
    await setClock(NOW);
    await inTurn(
      SHEETS.filter(({ what }) => wanted(what)),
      async ({ what, shots }) =>
        sheet(
          path.join(FRAMES, `${what}.webp`),
          shots.map((shot) => ({ staged: seen(shot), prompt: null })),
          4,
        ),
    );
    const { found, setting } = showering;
    if (wanted('shower-alone')) {
      const { eye } = underShower('', 0);
      await setClock(found.at * 1000);
      await shoot(path.join(FRAMES, 'shower-alone.png'), {
        ...eye,
        ...setting.room,
      });
    }
  },
  process.argv.includes('--small')
    ? { width: VIEWPORT.width / 2, height: VIEWPORT.height / 2 }
    : VIEWPORT,
);
