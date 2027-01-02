import { useCallback } from 'react';

import type { Room } from '@/cube/entities/world';
import { strayedTo } from '@/cube/features/creatures';
import { strolled } from '@/cube/widgets/strolls';

import { usePolled } from '../../polling';
import type { Waking } from '../../waking';

/** How often a creature is looked for, in ms. */
const LOOKS_EVERY = 1000;

/** The room a creature is in, away from its drawing; null while it is by that, or nobody knows yet. */
export function useStrayed(waking: Waking): Room | null {
  const look = useCallback(() => {
    const at = { epochMs: Date.now() };
    return strayedTo(waking, waking, at, strolled)?.room ?? null;
  }, [waking]);
  return usePolled<Room | null>(look, LOOKS_EVERY);
}
