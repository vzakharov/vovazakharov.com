import type { Pose, Room, Spotted } from '../../room';
import { holdsSpot, type Segment } from './convex';
import { BED } from './flight';
import {
  type Footing,
  heightAt,
  LEVEL_FLOOR,
  type WithFooting,
} from './footing';

/** Walls that may say what there is to stand on between them: a level floor wherever they do not. */
export type Grounded = Partial<WithFooting>;

/** How high the ground is at a place among some walls, from its floor's own level: 0, or less where a track runs. */
export const groundAt = ({ footingOf }: Grounded, at: Spotted): number =>
  footingOf === undefined ? 0 : heightAt(footingOf(at), at);

/** Whether one at a place among some walls stands on a track's bed. */
export const isOnBed = (walls: Grounded, at: Spotted): boolean =>
  groundAt(walls, at) === BED;

/** Whether one at a place among some walls stands on a track itself: on its bed, and between the ends of its sleepers. */
export const isOnSleepers = (walls: Grounded, at: Spotted): boolean =>
  isOnBed(walls, at) &&
  walls.footingOf?.(at).sleepers.some((strip) => holdsSpot(strip, at)) === true;

/** What is in the way of a body by its feet: always, and of one who stands lower than it. */
type Underfoot = { rails: Segment[]; ledges: Segment[] };

const NONE: Underfoot = { rails: [], ledges: [] };

const NEAR = [-1, 0, 1] as const;

/** What is in the way in `pose`'s room and in those about it, in its frame. */
export function underfootOf(
  { footingOf }: Grounded,
  { n, x, y }: Pose,
): Underfoot {
  // Walls stand all round the rooms a track runs through.
  if (footingOf === undefined || footingOf({ n, x, y }) === LEVEL_FLOOR)
    return NONE;
  const about = NEAR.flatMap((south) =>
    NEAR.map((east) => {
      const room: Room = { n, x: x + BigInt(east), y: y + BigInt(south) };
      const shifted = ({ a, b }: Segment): Segment => ({
        a: { u: a.u + east, v: a.v + south },
        b: { u: b.u + east, v: b.v + south },
      });
      return { footing: footingOf(room), shifted };
    }),
  );
  const all = (of: (footing: Footing) => readonly Segment[]): Segment[] =>
    about.flatMap(({ footing, shifted }) =>
      of(footing).map((segment) => shifted(segment)),
    );
  return {
    rails: all(({ rails }) => rails),
    ledges: all(({ ledges }) => ledges),
  };
}
