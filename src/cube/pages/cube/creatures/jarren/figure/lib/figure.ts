import type { InRoomOf, Quad } from '@/cube/entities/world';

import { face } from './face';
import { hair } from './hair';
import type { Bearing } from './pose';
import { skull } from './skull';
import type { Drafting, Putting } from './surface';
import { trainer } from './trainers';
import { trousers } from './trousers';

const PARTS = {
  trousers,
  'left-trainer': (drafting: Drafting, pose: Bearing) =>
    trainer(drafting, pose, 'left'),
  'right-trainer': (drafting: Drafting, pose: Bearing) =>
    trainer(drafting, pose, 'right'),
  skull,
  face,
  hair,
} as const;

/** What of her comes off the sheet at once. */
export type Part = keyof typeof PARTS;

/** What of her is out: where each part is put, and null while it is on the sheet. */
type Out = InRoomOf & { placeOf: (part: Part) => Putting | null };

const inOrder = Object.keys(PARTS).filter(
  (part): part is Part => part in PARTS,
);

/** All of her that is out, as `pose` has her hold herself. */
export const figured = ({ room, placeOf }: Out, pose: Bearing): Quad[] =>
  inOrder.flatMap((part) => {
    const place = placeOf(part);
    return place ? PARTS[part]({ room, place }, pose) : [];
  });
