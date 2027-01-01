/** Sound as numbers: what a browser's buffer can be filled with. */
export type Samples = Float32Array<ArrayBuffer>;

/** Something heard at a level: 0 is silence, 1 as loud as anything gets. */
export type Loud = { loudness: number };

/** What holds a sound. */
export type Sampled = { samples: Samples };

/** Samples a second. */
export type Rated = { rate: number };

/** A sound and the rate it goes at, which is all it takes to play it. */
export type RatedSamples = Rated & Sampled;

/**
 * A sound made a piece at a time, so that no frame waits for the whole of it.
 * Its `samples` are to be played only once `render` has answered true.
 */
export type Rendering = RatedSamples & {
  /** Renders up to `count` samples more; true once the sound is whole. */
  render: (count: number) => boolean;
};
