import type { Order } from './geometry';

/** Square pillars `halfWide` of a room either side of their middle, and arches bent at one corner. */
export const plainOrder = (halfWide: number): Order => ({
  pillarOf: () => ({ halfWide, quarterFaces: 0, flares: 0 }),
  archOf: () => ({
    spring: 0.3,
    apex: 0.4,
    half: [
      [0, 0],
      [1, 1],
    ],
    blocks: [0, 0],
    keystone: 0,
  }),
});
