import type { Posed, Room } from '@/cube/entities/world';

/** The eye's pose, and the rooms of its floor its view was built from. */
export type Here = Posed & { seen: readonly Room[] };

/** What the scene tells a map each frame: where the eye is, null out of doors. */
export type Charting = { here: () => Here | null };
