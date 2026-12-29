import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import type { HungFlat, Quad } from '@/cube/entities/world';

import { shifted, type Tools } from '../../tools';
import { dialCase, dialHands } from './dial';
import { digitalCase, digitalDigits } from './digits';
import type { ClockLook } from './looks';

/** A clock by how high its middle hangs, in room sides, and its looks: plain data, for one thread to tell another. */
export type HungClock = HungFlat & { look: ClockLook };

const upAt = (quads: readonly Quad[], { hungAt }: HungClock): Quad[] =>
  shifted(quads, [0, hungAt * ROOM_METRES, 0]);

/** All of a clock that never moves. */
export function clockCase(tools: Tools, clock: HungClock): Quad[] {
  const { look } = clock;
  const quads =
    look.kind === 'digital' ? digitalCase(tools, look) : dialCase(tools, look);
  return upAt(quads, clock);
}

/** What the clock `clockCase` made says `oclock` hours into its day: its hands, slowest first, or its digits. */
export function clockHands(
  tools: Tools,
  clock: HungClock,
  oclock: number,
): Quad[] {
  const { look } = clock;
  const quads =
    look.kind === 'digital'
      ? digitalDigits(tools, look, oclock)
      : dialHands(tools, look, oclock);
  return upAt(quads, clock);
}
