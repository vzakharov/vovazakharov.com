import type { Vec3 } from '@/cube/entities/world';

/** How many trains light a frame at the most, and how many carriages one has, as `lens-stage.wgsl` has it. */
const TRAINS_MOST = 2;
const COACHES_MOST = 5;

type Pair = readonly [number, number];

/**
 * The light a train throws. What is told of a carriage is in metres of its own,
 * ahead from its middle, up from a platform's top and to its right; where it
 * is, in rooms of the eye's frame.
 */
export type TrainLight = {
  /** What falls out through its windows, as linear light. */
  shed: Vec3;
  /** Where the two windows of half a carriage are along it, and how high they begin and end. */
  spans: readonly [Pair, Pair];
  band: Pair;
  /** How far its doors are open, left and right of the way its line goes, from 0 to 1. */
  ajar: Pair;
  /** How far its side is from its middle, how high its lamps hang, where its doorways are, and half of how wide. */
  measures: readonly [
    half: number,
    lamps: number,
    doorway: number,
    door: number,
  ];
  /** Its headlamps: where they are, the way they shine, how far down the tunnel that goes, in metres, and the light. */
  beam: {
    from: Vec3;
    along: Vec3;
    reach: number;
    shade: Vec3;
    strength: number;
  };
  /** Its carriages: where the middle of each is, and the way its line goes there, east and south. */
  coaches: ReadonlyArray<readonly [...Pair, ...Pair]>;
};

/** What throws a train's light. */
export type Shining = { light: TrainLight };

/** The trains a frame is lit by, the nearest first. */
export type Trainlit = { trains: readonly Shining[] };

const VECTORS = 7 + COACHES_MOST;

/** The floats all of them take in `Uniforms`. */
export const TRAIN_FLOATS = TRAINS_MOST * VECTORS * 4;

/** `trains` as `Uniforms` has them, as many as it takes. */
export function trainFloats(
  trains: readonly Shining[],
): Float32Array<ArrayBuffer> {
  const data = new Float32Array(TRAIN_FLOATS);
  for (const [nth, { light }] of trains.slice(0, TRAINS_MOST).entries()) {
    const { shed, spans, band, ajar, measures, beam, coaches } = light;
    const vectors = [
      [...shed, coaches.length],
      spans.flat(),
      [...band, ...ajar],
      measures,
      [...beam.from, beam.strength],
      [...beam.along, beam.reach],
      beam.shade,
      ...coaches.slice(0, COACHES_MOST),
    ];
    for (const [at, vector] of vectors.entries())
      data.set(vector, (nth * VECTORS + at) * 4);
  }
  return data;
}
