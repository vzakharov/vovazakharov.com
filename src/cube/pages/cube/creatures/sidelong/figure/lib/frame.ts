import {
  blended,
  type Located,
  minus,
  plus,
  times,
  type Vec3,
} from '@/cube/entities/world';
import { about, type Turn, turned } from '@/cube/features/happenings';

/** The way something's face looks. */
export type Fronted = { facewards: Vec3 };

/** Which way a thing stands: `rightwards` as whoever faces it has it, and `upwards` out of what it stands on. */
type Ways = Fronted & { rightwards: Vec3; upwards: Vec3 };

/** Those ways, from the point it stands on. */
export type Frame = Ways & Located;

/** `frame` turned about its own foot. */
export const turnedFrame = (
  { rightwards: right, upwards: up, facewards: front }: Ways,
  at: Vec3,
  turn: Turn,
): Frame => ({
  at,
  rightwards: turn(right),
  upwards: turn(up),
  facewards: turn(front),
});

/** How a body is held over its feet: raised and moved, in room sides, and leaning, in radians. */
export type Held = {
  raisedBy: number;
  sidewaysBy: number;
  forwardsBy: number;
  /** Towards its crown's side: at π/2 its face is upright. */
  rolledBy: number;
  /** Bowing the way it faces. */
  bowedBy: number;
  /** About its own up. */
  twistedBy: number;
};

/** The frame of a body held over `ground`, leaning about the point `hips` over its foot. */
export function heldOver(
  ground: Frame,
  hips: number,
  {
    raisedBy: raised = 0,
    sidewaysBy: sideways = 0,
    forwardsBy: forwards = 0,
    rolledBy: rolled = 0,
    bowedBy: bowed = 0,
    twistedBy: twisted = 0,
  }: Partial<Held>,
): Frame {
  const { at, rightwards: right, upwards: up, facewards: front } = ground;
  const turn = turned(
    about(up, twisted),
    about(front, rolled),
    about(right, bowed),
  );
  const pivot = plus(
    plus(at, times(up, hips + raised)),
    plus(times(right, sideways), times(front, forwards)),
  );
  return turnedFrame(ground, minus(pivot, times(turn(up), hips)), turn);
}

/** What stands in a frame: the point `[right, up, front]` of it, in the room. */
export const inFrame = (
  { at, rightwards: right, upwards: up, facewards: front }: Frame,
  [x, y, z]: Vec3,
): Vec3 => plus(plus(plus(at, times(right, x)), times(up, y)), times(front, z));

export const midway = (a: Vec3, b: Vec3, share: number, hop: Vec3): Vec3 =>
  plus(blended(a, b, share), times(hop, Math.sin(Math.PI * share)));
