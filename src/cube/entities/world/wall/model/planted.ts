import { pathHash } from '@/dice/shared/roll';

import worldJson from '../config/world.json';
import { parseWorld } from './world';

/** The committed world, `scripts/plant.ts`'s output. */
export const planted = parseWorld(worldJson);

/** The planted world's word for what a path names, the same for everyone. */
export const plantedWord = pathHash(planted.seed);
