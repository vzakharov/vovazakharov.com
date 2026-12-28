import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { Ajar, GroundPose, Posed } from '@/cube/entities/world';

import type { Eyesight, LineOfSight } from './sighting';

/** Nearby players are sampled only while painting and never charted. */
type Nearby = Posed & {
  walkers: ((floor: number) => Iterable<GroundPose>) | undefined;
};

export type Players = Nearby & LineOfSight;

/**
 * The eye's pose, how wide and far it sees from there, the door the body has
 * `opened`, and the instant on the shared clock, which says where that leads if
 * it is a portal. A door a being throws open is never told: whatever a map had
 * through it would give away that somebody went there.
 */
type Here = Nearby & Eyesight & AtEpoch & { opened: Ajar | null };

/** What the scene tells a map each frame: where the eye is, null out of doors. */
export type Charting = { here: () => Here | null };
