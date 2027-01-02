import type { Pose } from '@/cube/entities/world';

import {
  type Follow,
  followPlanted,
  pushCheat,
  type Start,
  writeAwake,
  writeCheat,
  writeRiding,
} from '../../../start';
import type { ComingIn } from './walk-outside';

/** The URL of a walk, kept up with it as it goes. */
type WalkAddress = ComingIn & {
  /** A frame of a walk that has a place, as `Follow` has it. */
  follow: Follow;
  /** A frame of a walk that is on a train. */
  rides: () => void;
  /** The walk has gone to floor `n` by its number, and has no address from then. */
  cheated: (n: Pose['n']) => void;
};

/** The address of a walk from `start`; one that is not `resumable` has none to keep. */
export function walkAddress(
  { pose: { n: floor }, ashore, resumable, hatch, fell }: Start,
  onError: (error: Error) => void,
): WalkAddress {
  let earned = resumable;
  const following = (): Follow =>
    followPlanted(floor, { hatch, fell }, onError);
  // A walk that starts on the shore has no address until it climbs in.
  let follow: Follow | null = earned && ashore === null ? following() : null;
  return {
    awoke: () => {
      if (earned) writeAwake();
    },
    climbedIn: () => {
      if (earned) follow ??= following();
    },
    follow: (pose, standing, seconds, carried) => {
      // A walk with no address to keep gets its floor's entry.
      if (carried === true && follow === null) pushCheat(pose.n);
      follow?.(pose, standing, seconds, carried);
    },
    rides: () => {
      if (follow !== null) writeRiding();
    },
    cheated: (n) => {
      earned = false;
      follow = null;
      writeCheat(n);
    },
  };
}
