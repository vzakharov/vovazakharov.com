import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { Ajar, GroundPose, Posed } from '@/cube/entities/world';

import type { Eyesight, LineOfSight } from './sighting';

/** Nearby players are sampled only while painting and never charted. */
type Nearby = Posed & {
  walkers: ((floor: number) => Iterable<GroundPose>) | undefined;
};

export type Players = Nearby & LineOfSight;

/**
 * The eye's pose, how wide and far it sees from there, the door the body
 * has `opened`, the one it sees `ajar`, which a being may have thrown open
 * instead, and the instant on the shared clock, which says where a portal
 * among them leads.
 */
type Here = Nearby &
  Eyesight &
  AtEpoch & { opened: Ajar | null; ajar: Ajar | null };

/** What the scene tells a map each frame: where the eye is, null out of doors. */
export type Charting = { here: () => Here | null };
