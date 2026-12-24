import { z } from 'zod';

import { isWorldNumber } from '@/dice/shared/roll';

export const worldNumber = z.string().max(128).refine(isWorldNumber);
