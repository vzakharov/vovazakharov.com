import { z } from 'zod';

import { isWorldNumber } from '@/dice/shared/roll';

export const worldNumberSchema = z.string().max(128).refine(isWorldNumber);
