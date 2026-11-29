import type { DoorWall, Posed } from '@/cube/entities/world';

import type { Reach } from './sighting';

/** The eye's pose, how wide and far it sees from there, and the door the body holds open. */
export type Here = Posed & Reach & { opened: DoorWall | null };

/** What the scene tells a map each frame: where the eye is, null out of doors. */
export type Charting = { here: () => Here | null };
