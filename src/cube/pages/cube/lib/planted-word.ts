import { pathHash } from '@/dice/shared/roll';

import { planted } from '@/cube/entities/world';

/** The planted world's word for what a path names, the same for everyone. */
export const plantedWord = pathHash(planted.seed);
