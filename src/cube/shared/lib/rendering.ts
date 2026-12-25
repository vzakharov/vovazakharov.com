/** Samples a second. */
export type Rated = { rate: number };

/**
 * A sound made a piece at a time, so that no frame waits for the whole of it.
 * Its `samples` are to be played only once `render` has answered true.
 */
export type Rendering = Rated & {
  samples: Float32Array<ArrayBuffer>;
  /** Renders up to `count` samples more; true once the sound is whole. */
  render: (count: number) => boolean;
};
