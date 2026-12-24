/**
 * What any body on foot is held to, a player's or a being's alike, in room
 * sides of the floor it stands on.
 */

/**
 * The radius of a whole body's collision circle: 0.6 m across on floor 1. A
 * body's own is this times its `scale`.
 */
export const BODY_RADIUS = 0.06;

/** Eye height over the slab: 1.6 m on floor 1. */
export const EYE_HEIGHT = 0.32;

/** The eye's vertical field of view, in radians. */
export const FOV_Y = (70 * Math.PI) / 180;

/** How far to either side of where it looks an eye sees on a screen of 16 by 9, in radians. */
export const HALF_LOOK = Math.atan((Math.tan(FOV_Y / 2) * 16) / 9);

/** Walking speed in room sides a second: 1.4 m/s on floor 1. */
export const WALK_SPEED = 0.28;

/** Running speed, the body's pace while it runs: 3.5 m/s on floor 1. */
export const RUN_SPEED = 0.7;

/** A revenant's pace on the hunt: a little over a walk, so walking off is no escape and running is. */
export const HUNT_SPEED = 0.34;

/** Room sides an eye is taken to see along a floor, where who sees whom is worked out. */
export const SIGHT = 24;
