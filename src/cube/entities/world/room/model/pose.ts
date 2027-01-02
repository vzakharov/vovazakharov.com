import type { Placed, Scaling } from '@/scene/shared/lib/plane';

import type { Vec3 } from '@/gpu/shared/view';

import type { InRoomOf, Room } from './room';

/** A point in some room's frame, in room sides: `u` east, `v` south. */
export type InRoom = { u: number; v: number };

/** A thing mounted in a room: its foot, in the room's frame, and the way it faces. */
export type WallMounted = Placed<InRoom> & {
  /** The unit direction it faces, into the room. */
  facing: InRoom;
};

/** The way a thing faces on the floor. */
export type Heading = {
  /** Radians; 0 looks east (+u), π/2 looks south (+v). */
  yaw: number;
};

/** Where a thing is, in its room's frame. */
export type Located = { at: Vec3 };

/** A thing at a point of some room. */
export type Stationed = InRoomOf & Located;

/**
 * A small thing left lying in its room: the middle of its underside, and
 * which way its length points.
 */
export type Lying = Stationed & Heading;

/**
 * Where a small thing is, lying or held: its middle, the way its length runs
 * and the way its face looks, unit and square to each other. A matchbox's face
 * is its label, a pen's the side its clip is on.
 */
export type ThingAt = { centred: Vec3; lengthwise: Vec3; faceward: Vec3 };

/** Where an eye looks. */
export type Gazing = Heading & {
  /** Radians above the horizon, clamped to ±89°. */
  elevation: number;
};

/** A gaze's own axes, unit and square to each other, in its room's frame. */
export type Gaze = { ahead: Vec3; right: Vec3; up: Vec3 };

/** Which room a thing is in, and where in it. */
export type Spotted = Room & InRoom;

/** Eye height over the slab, in room sides; under 0 while falling. */
export type EyeRaised = { eyeAbove: number };

/** A player's location and facing on a floor plan. */
export type GroundPose = Spotted & Heading;

/** An eye's room, its spot in the room and its gaze, whatever its height. */
export type Standing = GroundPose & Gazing;

/**
 * Where an eye is in the cube, in the units of the floor it stands on, `u` and
 * `v` each in `[0, 1)`. Every renderer and collision reads positions this way,
 * so no float ever carries a floor-67 coordinate. Its `scale` is the body's
 * size in those units: 1 a person of this floor, ½ after a fall through its
 * hole, a person of the next.
 */
export type Pose = Standing & Scaling & EyeRaised;

/** Something carrying an eye's pose. */
export type Posed = { pose: Pose };
