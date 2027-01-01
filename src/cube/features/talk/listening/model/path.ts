import { type Mouth, mouths, type Shape } from './mouths';

/** Frames past one that its shape is settled by. */
export const PATH_AHEAD = 5;

/** How dear a jump of the mouth is against a miss of the sound. */
const STIFF = 8;

/** The same where one of the two frames has no voice in it. */
const VOICELESS = 0.25;

/** How much a miss counts in a frame with no voice, whose shape is mostly guessed. */
const UNVOICED = 0.1;

/** How dear it is to move each of a mouth's numbers, by their logarithms. */
const DEAR = [1, 1.2, 0.6, 0.15] as const;

// Written out, being asked a few thousand times a frame.
const farFrom = ({ logs: to }: Shape, { logs: from }: Shape): number =>
  DEAR[0] * Math.abs(to[0] - from[0]) +
  DEAR[1] * Math.abs(to[1] - from[1]) +
  DEAR[2] * Math.abs(to[2] - from[2]) +
  DEAR[3] * Math.abs(to[3] - from[3]);

/** One frame of the path: the nearest shape in each corner, which corner each came from, and the best to end in. */
type Step = {
  picks: readonly Shape[];
  back: Int32Array;
  endsIn: number;
  isVoiced: boolean;
};

/** The way a mouth went, found a frame at a time: near the sound, and no jumpier than it has to be. */
export type Path = {
  /** Takes the next frame's bands, and whether a voice is in it; answers with those of the shape nearest it. */
  step: (now: Float64Array, isVoiced: boolean) => Float64Array;
  /** The shape `PATH_AHEAD` frames before the newest, by its place in `mouths().known`; null before there are so many. */
  settled: () => { shape: number; mouth: Mouth } | null;
};

const shapeAt = (shapes: readonly Shape[], place: number): Shape => {
  const shape = shapes[place];
  if (shape === undefined) throw new Error('No such shape of the mouth');
  return shape;
};

export function pathOf(): Path {
  const { known, corners, nearest } = mouths();
  const steps: Array<Step & { places: Int32Array }> = [];
  let costs = new Float64Array(corners);
  return {
    step: (now, isVoiced) => {
      const places = new Int32Array(corners);
      const misses = new Float64Array(corners);
      nearest(now, places, misses);
      const picks = Array.from(places, (place) => shapeAt(known, place));
      const back = new Int32Array(corners);
      const next = Float64Array.from(misses);
      const before = steps.at(-1);
      if (before !== undefined) {
        const stiff = STIFF * (isVoiced && before.isVoiced ? 1 : VOICELESS);
        for (const [j, to] of picks.entries()) {
          let best = Number.POSITIVE_INFINITY;
          for (const [k, from] of before.picks.entries()) {
            const total = (costs[k] ?? 0) + stiff * farFrom(to, from);
            if (total < best) {
              best = total;
              back[j] = k;
            }
          }
          next[j] = best + (misses[j] ?? 0) * (isVoiced ? 1 : UNVOICED);
        }
      }
      const least = Math.min(...next);
      costs = next.map((cost) => cost - least);
      steps.push({ picks, places, back, endsIn: costs.indexOf(0), isVoiced });
      if (steps.length > PATH_AHEAD + 1) steps.shift();
      return picks[misses.indexOf(Math.min(...misses))]?.bands ?? now;
    },
    settled: () => {
      const [first] = steps;
      const newest = steps.at(-1);
      if (steps.length <= PATH_AHEAD || newest === undefined) return null;
      let at = newest.endsIn;
      for (const step of steps.slice(1).toReversed()) at = step.back[at] ?? 0;
      const shape = first?.places[at] ?? 0;
      const { mouth } = shapeAt(known, shape);
      return { shape, mouth };
    },
  };
}
