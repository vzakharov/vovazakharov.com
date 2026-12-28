import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import type { HungFlat, Quad } from '@/cube/entities/world';

import { shifted, type Tools, type Varied } from '../../tools';
import { dialCase, dialHands } from './dial';
import { digitalCase, digitalDigits } from './digits';
import { clockLook } from './looks';

/** A clock by how high its middle hangs, in room sides, and its looks. */
type Hung = HungFlat & Varied;

const upAt = (quads: readonly Quad[], { hungAt }: Hung): Quad[] =>
  shifted(quads, [0, hungAt * ROOM_METRES, 0]);

/** All of a clock that never moves. */
export function clockCase(tools: Tools, clock: Hung): Quad[] {
  const look = clockLook(clock.vary);
  const quads =
    look.kind === 'digital' ? digitalCase(tools, look) : dialCase(tools, look);
  return upAt(quads, clock);
}

/** What the clock `clockCase` made says `oclock` hours into its day: its hands, slowest first, or its digits. */
export function clockHands(tools: Tools, clock: Hung, oclock: number): Quad[] {
  const look = clockLook(clock.vary);
  const quads =
    look.kind === 'digital'
      ? digitalDigits(tools, look, oclock)
      : dialHands(tools, look, oclock);
  return upAt(quads, clock);
}
