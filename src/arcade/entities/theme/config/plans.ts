/** What a bar of a tune does with the bar it all comes from. */
export type Turn =
  /** Says it. */
  | 'same'
  /** Says what goes with it. */
  | 'answer'
  /** Upside down. */
  | 'turned'
  /** Its pitches backwards, in its own rhythm. */
  | 'mirrored'
  /** Its beginning alone, twice, the second time further on. */
  | 'pieces'
  /** Half as fast; two of these in a row are the whole of it. */
  | 'slowed'
  /** Comes to rest, on the way or home. */
  | 'open'
  | 'home';

/** A bar's turn, and how many degrees up it is taken. */
export type Bar = readonly [turn: Turn, lift: number];

/** Eight bars that say what a tune is about, and end at home. */
export const TELLINGS = {
  period: [
    ['same', 0],
    ['answer', 0],
    ['same', 0],
    ['open', 0],
    ['same', 0],
    ['answer', 0],
    ['pieces', 1],
    ['home', 0],
  ],
  sentence: [
    ['same', 0],
    ['answer', 0],
    ['same', 2],
    ['answer', 2],
    ['pieces', 2],
    ['pieces', 1],
    ['pieces', 0],
    ['home', 0],
  ],
  riddle: [
    ['same', 1],
    ['turned', -2],
    ['same', 1],
    ['open', -2],
    ['same', 2],
    ['turned', -1],
    ['pieces', 1],
    ['home', 0],
  ],
  chant: [
    ['same', 0],
    ['same', 0],
    ['same', 1],
    ['open', 0],
    ['same', 0],
    ['same', 0],
    ['pieces', 2],
    ['home', 0],
  ],
  ladder: [
    ['same', -1],
    ['same', 0],
    ['same', 1],
    ['open', 2],
    ['same', 3],
    ['same', 1],
    ['answer', 0],
    ['home', 0],
  ],
} as const satisfies Record<string, readonly Bar[]>;

/** Eight bars that go elsewhere, and end wanting home. */
export const LEAVINGS = {
  bridge: [
    ['turned', 3],
    ['answer', 2],
    ['turned', 2],
    ['open', 2],
    ['turned', 3],
    ['pieces', 3],
    ['pieces', 1],
    ['open', 0],
  ],
  broad: [
    ['slowed', 2],
    ['slowed', 2],
    ['answer', 2],
    ['open', 1],
    ['slowed', 3],
    ['slowed', 3],
    ['pieces', 2],
    ['open', 0],
  ],
  chase: [
    ['pieces', 3],
    ['pieces', 2],
    ['pieces', 1],
    ['open', 0],
    ['pieces', 3],
    ['pieces', 2],
    ['mirrored', 1],
    ['open', 1],
  ],
  below: [
    ['mirrored', -3],
    ['answer', -2],
    ['mirrored', -2],
    ['open', -1],
    ['mirrored', 0],
    ['turned', 1],
    ['pieces', 2],
    ['open', 1],
  ],
} as const satisfies Record<string, readonly Bar[]>;

/** The lines a bar can follow, from 0 to 1 by way of these, its notes evenly along it. */
export const CONTOURS = {
  arch: [0, 0.7, 1, 0.6, 0],
  valley: [1, 0.3, 0, 0.4, 1],
  rise: [0, 1],
  fall: [1, 0],
  wave: [0.4, 1, 0.4, 0, 0.4],
  hook: [0, 0, 1, 0.5],
  dive: [0, 1, 0.7, 0.4, 0.2],
  call: [0.5, 0.5, 0.5, 1],
} as const satisfies Record<string, readonly number[]>;

/** The parts of a loop, one after another; a mark is a telling said again with more to it. */
export const FORMS: ReadonlyArray<
  readonly [marks: readonly string[], weight: number]
> = [
  [['A', "A'", 'B', "A'"], 5],
  [['A', 'B', "A'"], 3],
  [['A', "A'", 'B', 'B', "A'"], 2],
  [['A', 'B', "A'", 'B'], 2],
];
