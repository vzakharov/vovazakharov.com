import type { Ranged } from '@/kernel/shared/typings';

import type { Thing } from '@/cube/shared/lib/thing';

/** How big it would be as it puts itself on most things, 1 being as it walks about. */
const ANY: Ranged = { from: 1.1, to: 0.6 };

/** What a room may be furnished with that is flat enough in front to be somebody, from how big it is on that to how small it would go. */
export const WEARABLE = {
  'water-cooler': { from: 0.9, to: 0.5 },
  'filing-cabinet': ANY,
  'server-rack': ANY,
  'notice-board': ANY,
  'vending-machine': ANY,
  'arcade-cabinet': { from: 1, to: 0.5 },
  'cubicle-screen': ANY,
  'cardboard-box': { from: 1, to: 0.5 },
  /** On the head, which is no bigger. */
  mannequin: { from: 0.4, to: 0.3 },
  copier: ANY,
  whiteboard: ANY,
  tv: { from: 1, to: 0.5 },
  bookshelf: ANY,
  locker: ANY,
  wardrobe: ANY,
  payphone: { from: 1, to: 0.5 },
  tank: ANY,
  monolith: ANY,
  mirror: ANY,
  window: ANY,
  curtain: ANY,
  crate: { from: 1, to: 0.5 },
} as const satisfies Partial<Record<Thing, Ranged>>;

export const isWearable = (thing: string): thing is keyof typeof WEARABLE =>
  Object.hasOwn(WEARABLE, thing);

/** What it is once it is on: a thing of `WEARABLE`, a stall's shut door, or a bare wall. */
export type Worn = keyof typeof WEARABLE | 'stall' | 'wall';

/** On a wall or a door, of which there is as much as it likes. */
export const AT_LARGE: Ranged = { from: 1.1, to: 0.8 };

/** How much room it takes and how high it reaches as it goes about, in room sides. */
export const FIGURE_SIZE = { elbows: 0.085, tall: 0.27 };
