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
} from '../../body';
import { type Around, NONE_AROUND, play } from '../../play';
import { allOpen, FRAME, room, use } from '../../play.test-kit';

const chest: Vec3 = [0.35, 0.235, 0.5];

export const beside = standingAt({
  ...room,
  u: 0.52,
  v: 0.52,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw: Math.PI - 0.4,
  elevation: 0,
});

/** Every frame of an act begun by a press with `around` in reach, under what `inputOf` gives each. */
export function acted(
  around: Around,
  inputOf: (player: Player) => Partial<Input>,
  start = beside,
): Player[] {
  const played = [play(start, use, FRAME, allOpen, null, around)];
  for (;;) {
    const last = played.at(-1);
    assert.ok(last);
    if (last.act === null) return played;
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

export const withMannequin: Around = { ...NONE_AROUND, chest };

export const order = (match: Input['match']): Input => ({ ...STILL, match });

/** Every frame of `seconds` of `input` from `player`, among `walls` and with `here` in the room. */
export function through(
  player: Player,
  seconds: number,
  input: Partial<Input> = {},
  walls: Walls = allOpen,
  here: Holed | null = null,
): Player[] {
  const played = [player];
  for (let t = 0; t < seconds; t += FRAME) {
    const last = played.at(-1) ?? player;
    const frame = { ...STILL, ...input };
    played.push(play(last, frame, FRAME, walls, here));
  }
  return played.slice(1);
}

export const lastOf = (played: readonly Player[]): Player => {
  const last = played.at(-1);
  assert.ok(last);
  return last;
};

/** Two rooms' matchboxes. */
export const BOX = '1/2/3';
export const OTHER_BOX = '1/4/4';

const drawn = play(beside, order({ box: BOX }), FRAME, allOpen, null);
export const held = lastOf(through(drawn, 1));
export const struck = through(play(held, use, FRAME, allOpen, null), 0.6);
export const lit = lastOf(struck);
