import { useCallback } from 'react';

import { strolled } from '@/cube/widgets/strolls';

import { usePolled } from '../../polling';
import type { Waking } from '../../waking';
import { type Meeting, meetingNow } from '../lib/meeting';

/** How often a creature is looked for, in ms. */
const LOOKS_EVERY = 1000;

/** Where to meet a creature that is about the maze; null while it is not, or nobody knows yet. */
export function useMeeting(waking: Waking): Meeting | null {
  const look = useCallback(
    async (last: Meeting | null) =>
      meetingNow(last, waking, { epochMs: Date.now() }, strolled),
    [waking],
  );
  return usePolled<Meeting | null>(look, LOOKS_EVERY);
}
