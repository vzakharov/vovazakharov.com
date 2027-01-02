import { smoothstep } from '@/scene/shared/lib/ease';

/** Where the points to the other track are, in rooms from where a train stands at an end: past the platform's own end, and a train's. */
const POINTS = { from: 7.5, to: 15.5 } as const;

/** How much of its way over from the one track to the other a train has behind it so far from where it stood at an end, from 0 to 1. */
export const crossedBy = (away: number): number =>
  smoothstep(POINTS.from, POINTS.to, away);
