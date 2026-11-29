import type { Posed } from '@/cube/entities/world';

import type { Reach } from './sighting';

/** The eye's pose, and how wide and far it sees from there. */
export type Here = Posed & Reach;

/** What the scene tells a map each frame: where the eye is, null out of doors. */
export type Charting = { here: () => Here | null };
