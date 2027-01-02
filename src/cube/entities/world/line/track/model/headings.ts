import type { Crossroads, Spot } from '../../grid';
import { type Course, coursesFrom, haltBy, type Towns } from '../../network';
import { TRACK_BY, type Tracks } from './tracks';

/** A line's track along its platform at a station, from the platform's middle out, the way it goes on. */
export type WithTrack = { track: readonly Spot[] };

/** A way a line goes on from a station. */
type Heading = Course & WithTrack;

/** What tells the ways on from a station, line by line; none where there is no station. */
export type HeadingsAt = (at: Crossroads) => ReadonlyArray<readonly Heading[]>;

/** The border between two crossroads next to each other, as `trackBy` has it. */
export const stretchBetween = (
  a: Crossroads,
  b: Crossroads,
): [from: Crossroads, isUpright: boolean] => [
  [Math.min(a[0], b[0]), Math.min(a[1], b[1])],
  a[0] === b[0],
];

/** A platform's track is told by one in so many of its points. */
const TOLD = 4;

export const headings =
  (towns: Towns, { trackBy }: Tracks): HeadingsAt =>
  (at) => {
    const halt = haltBy(towns, at);
    if (halt === null) return [];
    /** The platform's track out toward `by`, the next crossroads. */
    function trackToward(by: Crossroads): readonly Spot[] {
      const track = trackBy(...stretchBetween(at, by));
      if (track === null) throw new Error('No track where a line goes on');
      const [first] = track.joins;
      const own = first[0] === at[0] && first[1] === at[1] ? 0 : 1;
      const along = track.points.filter(
        (_, nth) =>
          track.by[nth] === TRACK_BY.platform && track.ofJoin[nth] === own,
      );
      const out = own === 0 ? along : along.toReversed();
      return out.filter((_, nth) => nth % TOLD === 0 || nth === out.length - 1);
    }
    return coursesFrom(towns, halt).map((courses) =>
      courses.map((course) => ({ ...course, track: trackToward(course.by) })),
    );
  };
