import { FISH_PENS } from '../../figure';

/** The water it has about it, on the floor or in the air. */
export const WATER_PAINT = { stuff: 'plastic', tint: FISH_PENS.water } as const;
/** Air in that. */
export const AIR_PAINT = { stuff: 'plastic', tint: 0xe6_f7_fb } as const;
