import {
  type Find,
  inPlace,
  lyingAt,
  type LyingPen,
  matchAt,
  matchboxQuads,
  matchQuads,
  penQuads,
  placed,
  type Pose,
  type Quad,
  roomKey,
} from '@/cube/entities/world';
import { labelOf } from '@/cube/features/player';

/** What lies for the taking, where it lies. */
const lyingQuads = (thing: Find | LyingPen): Quad[] => {
  const [at, { room }] = [lyingAt(thing), thing];
  if (thing.as === 'pen') return penQuads(at, 1, room, thing);
  return thing.as === 'matchbox'
    ? matchboxQuads(at, 1, room, labelOf(roomKey(room)))
    : matchQuads(matchAt(at, 1), 1, room);
};

/** The quads, in the frame of `pose`, of what is `lying` in each room, but in those it is `gone` from. */
export const leftLying = (
  pose: Pose,
  lying: ReadonlyMap<string, Find | LyingPen>,
  gone: ReadonlySet<string>,
): Quad[] =>
  [...lying].flatMap(([key, thing]) =>
    gone.has(key) ? [] : inPlace(lyingQuads(thing), placed(pose, thing.room)),
  );
