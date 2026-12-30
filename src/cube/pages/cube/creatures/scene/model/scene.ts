import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { InSetting } from '@/cube/entities/world';
import type { Outing } from '@/cube/features/creatures';
import type { PinSpot } from '@/cube/features/decor';
import type { Happening } from '@/cube/features/happenings';

/** A restroom as it stands, and the spot in it a sheet hangs at. */
export type SheetThere = InSetting & { spot: PinSpot };

/** An instant of a creature's night: how far into it, its restroom, and the spot its sheet hangs at. */
export type NightScene = Outing & AtEpoch & SheetThere;

/**
 * What a creature shows and sounds like at an instant of its night, in its
 * restroom's frame, in room sides: a pure function of the scene, `NOTHING`
 * where it is all still on the paper. A quad past the restroom's walls names
 * the restroom as its room still.
 */
export type CreatureAct = (scene: NightScene) => Happening;
