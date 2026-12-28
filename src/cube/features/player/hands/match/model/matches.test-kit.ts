import assert from 'node:assert/strict';

import type { Quad, Vec3, Walls } from '@/cube/entities/world';

import {
  type Cue,
  EYE_HEIGHT,
  type Holed,
  type Input,
  type Player,
  standingAt,
  STILL,
  type Ways,
} from '../../../body';
import { type Around, NONE_AROUND, play } from '../../../play';
import { allOpen, fire, FRAME, room, use } from '../../../play/index.test-only';

const chest: Vec3 = [0.35, 0.27, 0.5];

export const beside = standingAt({
  ...room,
  u: 0.52,
  v: 0.52,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw: Math.PI - 0.4,
  elevation: 0,
});

/** Every frame of an act or a find begun by a `press` with `around` in reach, under what `inputOf` gives each. */
export function acted(
  around: Around,
  inputOf: (player: Player) => Partial<Input>,
  start = beside,
  press = use,
): Player[] {
  const played = [play(start, press, FRAME, allOpen, null, around)];
  for (;;) {
    const last = played.at(-1);
    assert.ok(last);
    if (last.act === null && last.found === null) return played;
    assert.ok(played.length < 2000, 'never got there');
    const input = { ...STILL, ...inputOf(last) };
    played.push(play(last, input, FRAME, allOpen, null, around));
  }
}

export const cuesOf = (played: readonly Player[]): Cue[] =>
  played.flatMap(({ cues }) => [...cues]);

export const holds = (
  quads: readonly Quad[],
  surface: Quad['surface'],
): boolean => quads.some((quad) => quad.surface === surface);

/** The corners of what is `surface` among `quads`. */
export const cornersOf = (
  quads: readonly Quad[],
  surface: Quad['surface'],
): Vec3[] =>
  quads
    .filter((quad) => quad.surface === surface)
    .flatMap(({ corners }) => corners);

export const withMannequin: Around = { ...NONE_AROUND, chest };

export const order = (match: Input['match']): Input => ({ ...STILL, match });

/** Every frame of `seconds` of `input`, or of what it gives each, from `player`, among `walls` and with `here` in the room. */
export function through(
  player: Player,
  seconds: number,
  input: Partial<Input> | ((player: Player) => Partial<Input>) = {},
  walls: Walls = allOpen,
  here: Holed | null = null,
): Player[] {
  const played = [player];
  for (let t = 0; t < seconds; t += FRAME) {
    const last = played.at(-1) ?? player;
    const given = typeof input === 'function' ? input(last) : input;
    const frame = { ...STILL, ...given };
    played.push(play(last, frame, FRAME, walls, here));
  }
  return played.slice(1);
}

export const lastOf = (played: readonly Player[]): Player => {
  const last = played.at(-1);
  assert.ok(last);
  return last;
};

/** Walls that are doors, every one of them shut. */
export const allShut: Ways = {
  isOpenEast: () => false,
  isOpenSouth: () => false,
  isDoor: () => true,
};

/** Two rooms' matchboxes. */
export const BOX = '1/2/3';
export const OTHER_BOX = '1/4/4';

const drawn = play(beside, order({ box: BOX }), FRAME, allOpen, null);
export const held = lastOf(through(drawn, 1));
export const struck = through(play(held, fire, FRAME, allOpen, null), 0.6);
export const lit = lastOf(struck);

/** The stages of what the hands do through `played`, an act's or a find's, each once. */
export const stagesOf = (played: readonly Player[]): string[] => {
  const stages = played.flatMap(({ act, found }) =>
    found === null
      ? act !== null && 'stage' in act
        ? [act.stage]
        : []
      : [found.stage],
  );
  return stages.filter((stage, index) => stage !== stages[index - 1]);
};
