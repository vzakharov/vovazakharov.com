import { z } from 'zod';

/**
 * How a page and the room find each other: the socket's address and protocol,
 * the close code of someone leaving on purpose, and the words the room closes a
 * guest with when the other side dropped out instead.
 */
export const FLIGHT_SIGNAL = {
  path: '/signal',
  protocol: 'island-v1',
  leave: 4000,
  lost: 'Connection lost',
} as const;

/**
 * The height of a flight's picture, in the host page's `?height=`. The width
 * follows, since a flight is always 16:9, and both rows are whole multiples of
 * the 256 bytes WebGPU aligns a readback to.
 */
export const flightHeightSchema = z.enum(['720', '1440']).default('720');

/** How often a flight is drawn and sent, in frames a second: `FPS` in `sender.py`. */
export const FLIGHT_FPS = 60;

/** The STUN and TURN servers a peer connection looks for its route through. */
export const iceServersSchema = z.array(
  z.object({
    urls: z.union([z.string(), z.array(z.string())]),
    username: z.string().optional(),
    credential: z.string().optional(),
  }),
);
