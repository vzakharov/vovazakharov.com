/**
 * Shoots somebody talking, on the dev server: the cube's own announcement,
 * written down as a player's microphone would be, in the bubble beside a body,
 * from before, from the side, from behind, by a wall and from across the room,
 * and as a sheet of frames from the first sign to the last of the ink. Chromium
 * runs WebGPU on SwiftShader, so the frames say what the scene draws, not how
 * fast.
 *
 *   pnpm talk:cube                     # floor 7, to tmp/cube-talk/
 *   pnpm talk:cube --floors 7,12       # those
 *   pnpm talk:cube --out <dir>         # frames there instead
 *   pnpm talk:cube --only front,back   # those views, or the `sheet`
 */
import path from 'node:path';

import { FIRST_SHARED_FLOOR } from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import type { Heading, InRoom, Pose, Room } from '@/cube/entities/world';
import { IDLING, someoneAt } from '@/cube/features/happenings';
import { scribe, type Talk, talkAfter, talkDrawn } from '@/cube/features/talk';
import { lineFor, utter, voiceOf } from '@/cube/features/voice';

import { type SheetFrame, withCubePage } from './lib/cube-page';
import { SEARCHED_FROM, settingsOn } from './lib/planted-rooms';

import { flag } from '@/kernel/scripts/lib/argv';
import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';
import { inTurn } from '@/scene/scripts/lib/in-turn';

const FRAMES = path.resolve(
  flag('out') ?? path.join(REPO_ROOT, 'tmp/cube-talk'),
);
const FLOORS = (flag('floors') ?? String(FIRST_SHARED_FLOOR))
  .split(',')
  .map(Number);
const ONLY = flag('only')?.split(',');
const wanted = (what: string): boolean => ONLY?.includes(what) ?? true;

const NOW = SEARCHED_FROM * 1000;
const RATE = 48_000;
/** Samples the microphone hands over at a time. */
const PIECE = RATE / 100;
/** How long the key is held, in seconds. */
const HELD = 4;

/** How long after the key is let go whoever watches sees it, in seconds. */
const LATE = 0.3;

/** What a page has been told by `now`, in seconds since the key went down. */
type Told = (now: number) => Talk;

/** The announcement of floor `n` as the page of whoever hears it gets it. */
function heardOn(n: number): Told {
  const said = utter(
    lineFor('announcement', n, 0),
    voiceOf('building', n),
    RATE,
  );
  const write = scribe();
  write({ part: 'begin', sampleRate: RATE });
  const talks: Array<{ from: number; talk: Talk }> = [{ from: 0, talk: [] }];
  const hear = (messages: ReturnType<typeof write>, from: number): void => {
    for (const message of messages) {
      const talk = talkAfter(talks.at(-1)?.talk ?? [], message, from);
      talks.push({ from, talk });
    }
  };
  for (let at = 0; at < HELD * RATE; at += PIECE) {
    const samples = said.slice(at, at + PIECE);
    hear(write({ part: 'sound', samples }), (at + PIECE) / RATE);
  }
  hear(write({ part: 'end' }), HELD);
  return (now) => talks.findLast(({ from }) => from <= now)?.talk ?? [];
}

/** Where whoever talks stands, and the way they face. */
type Stand = InRoom & Heading;
const MIDST: Stand = { u: 0.6, v: 0.52, yaw: Math.PI };
/** With the wall to the south at their right shoulder. */
const WALLED: Stand = { u: 0.6, v: 0.91, yaw: 0 };

/** An eye `away` from the head of whoever stands at `stand`, `round` from before them, looking at the head and its bubble. */
function eyeOn(
  room: Room,
  { u, v, yaw }: Stand,
  away: number,
  round: number,
): Pose {
  const from = yaw + round;
  const [eastward, southward] = [Math.cos(from), Math.sin(from)];
  return {
    ...room,
    u: u + away * eastward,
    v: v + away * southward,
    eyeAbove: EYE_HEIGHT,
    scale: 1,
    yaw: Math.atan2(-southward, -eastward),
    elevation: 0,
  };
}

/** The views, each at an instant of the talk, in seconds since the key went down. */
const VIEWS = [
  { what: 'front', away: 0.34, round: 0.1, at: 3 },
  { what: 'aslant', away: 0.34, round: 0.9, at: 3 },
  { what: 'edge', away: 0.34, round: Math.PI / 2, at: 3 },
  { what: 'back', away: 0.34, round: Math.PI - 0.3, at: 3 },
  { what: 'near', away: 0.2, round: 0.1, at: 3 },
  { what: 'heard', away: 0.2, round: 0.1, at: 3, isHeard: true },
  { what: 'heard-far', away: 0.56, round: 0.2, at: 3, isHeard: true },
  { what: 'far', away: 0.56, round: 0.2, at: 3 },
  { what: 'walled', away: 0.32, round: 0.2, at: 3, stand: WALLED },
  { what: 'popped', away: 0.34, round: 0.1, at: HELD + LATE + 0.1 },
] as const satisfies ReadonlyArray<{
  what: string;
  away: number;
  round: number;
  at: number;
  stand?: Stand;
  isHeard?: boolean;
}>;

/** When a sheet's frames are of. */
const SHEET = [
  0.5,
  0.8,
  1.2,
  1.6,
  2.2,
  3,
  HELD,
  ...[0.02, 0.1, 0.18, 0.3, 0.5].map((past) => HELD + LATE + past),
];

/** The first room of floor `n` that is shut all round but to the west. */
function roomOn(n: number): Room {
  for (const { closed, room } of settingsOn(n, 32)) {
    const [east, south, west] = closed;
    if (east && south && !west) return room;
  }
  throw new Error(`Floor ${String(n)} has no such room`);
}

/** Whoever talks at `stand` as `told` has it at `at`, seen by `eye`, whose page `isHeard` says hears them. */
function staged(
  room: Room,
  { u, v, yaw }: Stand,
  talk: Talk,
  at: number,
  eye: Pose,
  isHeard = false,
): SheetFrame['staged'] {
  const someone = {
    room,
    feet: [u, 0, v] as const,
    yaw,
    scale: 1,
    going: IDLING,
    being: undefined,
    watches: [eye.u, EYE_HEIGHT, eye.v] as const,
  };
  const { quads, ink } = talkDrawn(
    talk,
    at,
    { room, at: someone.feet, yaw, scale: 1 },
    { isHeard },
  );
  return [eye, { moving: [...someoneAt(someone, NOW), ...quads], ink }];
}

await withCubePage(
  async ({ shoot, sheet, setClock }) => {
    await setClock(NOW);
    await inTurn(FLOORS, async (n) => {
      const told = heardOn(n);
      const room = roomOn(n);
      const named = (what: string, kind: string): string =>
        path.join(FRAMES, `${String(n)}-${what}.${kind}`);
      await inTurn(
        VIEWS.filter(({ what }) => wanted(what)),
        async ({ what, away, round, at, ...view }) => {
          const stand = 'stand' in view ? view.stand : MIDST;
          const isHeard = 'isHeard' in view && view.isHeard;
          const eye = eyeOn(room, stand, away, round);
          await shoot(
            named(what, 'png'),
            ...staged(room, stand, told(at), at, eye, isHeard),
          );
        },
      );
      if (!wanted('sheet')) return;
      const eye = eyeOn(room, MIDST, 0.26, 0.1);
      await sheet(
        named('sheet', 'webp'),
        SHEET.map((at) => ({
          staged: staged(room, MIDST, told(at), at, eye),
          prompt: null,
        })),
        4,
        [300, 230],
      );
    });
  },
  { width: 640, height: 400 },
);
