import { z } from 'zod';

export const FLIGHT_SIGNAL = {
  path: '/signal',
  protocol: 'island-v1',
  leave: 4000,
  lost: 'Connection lost',
} as const;

/** The STUN and TURN servers a peer connection looks for its route through. */
export const ICE_SERVERS = z.array(
  z.object({
    urls: z.union([z.string(), z.array(z.string())]),
    username: z.string().optional(),
    credential: z.string().optional(),
  }),
);
