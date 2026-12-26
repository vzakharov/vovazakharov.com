/** The most bodies at once; one more is not brought in. */
export const MOST_BODIES = 72;
/** The most cells a board has: four times what a glass shows, and something over. */
export const MOST_CELLS = 2048;
/** The most kinds a design has. */
export const MOST_KINDS = 16;

/** How many ticks back the player's way is known. */
export const TRACE = 256;
/** How finely the way is kept: steps to a cell. */
export const TRACE_STEPS = 64;

/** What the world's whole numbers are, by their slot. */
export const AT = {
  tick: 0,
  /** Whose dice the game throws, and how many times it has. */
  seed: 1,
  score: 2,
  lives: 3,
  round: 4,
  /** One of `STATUS`. */
  status: 5,
  tally: 6,
  /** One past the last body that may be alive. */
  bodies: 7,
  /** Ticks left of a scare. */
  scared: 8,
  /** Ticks the aim has held. */
  held: 9,
  /**
   * Which way things fall, in quarter turns from down; where that is to a
   * point, 0 for to it and 2 for from it.
   */
  down: 10,
  /** The first tick the button works again. */
  ready: 11,
  /** Ticks left in which nothing harms the player. */
  safe: 12,
  /** Whether the player moved in this tick. */
  moved: 13,
  /** The player's stick and button in this tick. */
  input: 14,
  /** The way the ranks march: 1 or -1, and how many ticks they yet go down. */
  march: 15,
  descent: 16,
  /** The rings of the board its wall has taken. */
  closed: 17,
  /** Which of an order's bodies is next. */
  next: 18,
  /** How many cells were free when the round began. */
  free: 19,
  /** Ticks left of the player's dash. */
  dash: 20,
  /** How long the tail is, in cells. */
  tail: 21,
  /** Ticks left before the player comes back in. */
  away: 22,
  /** The body the player swings round, plus one; 0 for none. */
  peg: 23,
  wide: 24,
  tall: 25,
  /** The first cell of an open trail, plus one; 0 where none is being laid. */
  opened: 26,
  draws: 27,
  /**
   * Which shape the player's piece is and how it is turned, four turns to a
   * shape; and the shape that comes next, plus one.
   */
  form: 28,
  coming: 29,
  /** The ticks the piece came in at, last came down a row at, and was first pushed at the way it is. */
  came: 30,
  fell: 31,
  pushed: 32,
  /** What was held the tick before. */
  was: 33,
  /** Which way the piece goes down, in quarter turns from down. */
  way: 34,
  /** What tells one lay of walls from another: the same number for the same walls. */
  walls: 35,
  /** The first tick a kind may come in again, by kind. */
  due: 36,
  /** How many of each kind there are. */
  counts: 52,
} as const;
const WHOLES = 68;

/** What the world's one fraction is, by its slot. */
export const METER = 0;
const FRACTIONS = 4;

export const STATUS = { playing: 0, won: 1, lost: 2 } as const;

/**
 * A body's fractions: where it is, its velocity a tick, how it last moved, and
 * how far it has to the next cell.
 */
export const X = 0;
export const Y = 1;
export const VX = 2;
export const VY = 3;
export const MX = 4;
export const MY = 5;
export const LEFT = 6;
export const REALS = 7;

/** A body's whole numbers. */
export const KIND = 0;
export const HEADING = 1;
export const FUSE = 2;
/** Ticks in which what met it does not meet it again. */
export const HUSH = 3;
export const HUE = 4;
/** The body that carries it, plus one; 0 for none. */
export const HOST = 5;
/** Ticks it is held where it is for; below zero, ticks it goes on as it was flung, whatever steers it. */
export const STUN = 6;
/** Whether it stands on something. */
export const GROUNDED = 7;
/** What one who vies for the player's aim has come to of it. */
export const GOT = 8;
/** The cell it is making for on its way there, plus one; 0 for none. */
export const WAY = 9;
export const MARKS = 10;

/**
 * A game under way: every number it has is in `buffer`, the arrays being views
 * of it, so that a world is copied by copying bytes.
 */
export type World = {
  readonly buffer: ArrayBuffer;
  readonly whole: Int32Array;
  readonly fraction: Float64Array;
  /** `REALS` a body. */
  readonly reals: Float64Array;
  /** `MARKS` a body, the first its kind plus one, 0 where there is none. */
  readonly marks: Int32Array;
  /** The kind lying in each cell, row by row. */
  readonly tiles: Uint8Array;
  /** How many looks at the board each tile has lain through, up to 255. */
  readonly ages: Uint8Array;
  /** The player's last places, `x` and `y` in turn. */
  readonly trace: Uint16Array;
};

const SPANS = {
  fraction: FRACTIONS * 8,
  reals: MOST_BODIES * REALS * 8,
  whole: WHOLES * 4,
  marks: MOST_BODIES * MARKS * 4,
  trace: TRACE * 2 * 2,
  tiles: MOST_CELLS,
  ages: MOST_CELLS,
};

/** An empty world. */
export function blankWorld(): World {
  const buffer = new ArrayBuffer(
    Object.values(SPANS).reduce((sum, span) => sum + span, 0),
  );
  let at = 0;
  const span = (bytes: number): number => {
    at += bytes;
    return at - bytes;
  };
  return {
    buffer,
    fraction: new Float64Array(buffer, span(SPANS.fraction), FRACTIONS),
    reals: new Float64Array(buffer, span(SPANS.reals), MOST_BODIES * REALS),
    whole: new Int32Array(buffer, span(SPANS.whole), WHOLES),
    marks: new Int32Array(buffer, span(SPANS.marks), MOST_BODIES * MARKS),
    trace: new Uint16Array(buffer, span(SPANS.trace), TRACE * 2),
    tiles: new Uint8Array(buffer, span(SPANS.tiles), MOST_CELLS),
    ages: new Uint8Array(buffer, span(SPANS.ages), MOST_CELLS),
  };
}

/** Makes `to` the same world as `from`. */
export function copyWorld(from: World, to: World): void {
  new Uint8Array(to.buffer).set(new Uint8Array(from.buffer));
}

export const whole = (world: World, slot: number): number =>
  world.whole[slot] ?? 0;

export const real = (world: World, body: number, field: number): number =>
  world.reals[body * REALS + field] ?? 0;

export function setReal(
  world: World,
  body: number,
  field: number,
  value: number,
): void {
  world.reals[body * REALS + field] = value;
}

export const mark = (world: World, body: number, field: number): number =>
  world.marks[body * MARKS + field] ?? 0;

export function setMark(
  world: World,
  body: number,
  field: number,
  value: number,
): void {
  world.marks[body * MARKS + field] = value;
}

/** The kind of `body`, or -1 where there is no such body. */
export const kindOf = (world: World, body: number): number =>
  mark(world, body, KIND) - 1;

export const countOf = (world: World, kind: number): number =>
  whole(world, AT.counts + kind);

export const tileAt = (world: World, cell: number): number =>
  world.tiles[cell] ?? 0;

/** The player's body is always the first, alive or not. */
export const PLAYER = 0;

export const isPlayerIn = (world: World): boolean =>
  mark(world, PLAYER, KIND) === 1;
