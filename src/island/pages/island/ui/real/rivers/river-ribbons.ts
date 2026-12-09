import {
  cross,
  dot,
  length,
  R,
  scaled,
  sub,
  sum,
  unit,
  type Vec3,
} from '@/island/shared/globe';
import {
  channelDepth,
  floodOf,
  type RiverNetwork,
  riverWidth,
  STATION,
} from '@/island/entities/terrain';

/**
 * Floats a ribbon's vertex holds, as `RiverVertex` reads them: its station's
 * place from the planet's centre in metres, as the float nearest each
 * coordinate and what that float leaves over; the unit way across the river
 * and how far along it the vertex lies, metres, the middle at 0; the height
 * the water stands at; how deep it is over the bed there, metres; how far
 * down its reach the station lies, metres; and the station's own: how deep
 * its middle is, and the share of the ribbon's reach its channel's half-width
 * takes, the rest being the shelf and the meanders' swing.
 */
export const RIBBON_FLOATS = 15;

/** Vertices a station holds: a shore, the middle, the other shore. */
const ACROSS = 3;

/** A bank on the inside of a bend reaches at most this share of the bend's radius. */
const INSIDE_BEND = 0.9;

/**
 * Widths of the river leaving a confluence over which it widens to its own,
 * and of the river joined over which a lesser arrival settles into it.
 */
const EASE_WIDTHS = 3;

/** Metres a lesser arrival's end lies under the river it joins, so that one draws over it. */
const SINK = 0.5;

/** No station: a course's end. */
const NONE = -1;

/** The radius of the circle through `a`, `b` and `c`, in their units; infinite on a line. */
function bendRadius(a: Vec3, b: Vec3, c: Vec3): number {
  const ab = length(sub(b, a));
  const bc = length(sub(c, b));
  const ca = length(sub(a, c));
  const twiceArea = length(cross(sub(b, a), sub(c, a)));
  return twiceArea > 0 ? (ab * bc * ca) / (2 * twiceArea) : Infinity;
}

/**
 * Every river of a network as a level ribbon of water at its water's height,
 * out past its banks over the shelf beyond them (`floodOf`), so the carved
 * ground's own relief draws the shoreline where it climbs out of the water, as
 * it draws the sea's: three vertices a station, all at the station itself,
 * which the shader moves apart, and four triangles a segment. The course runs
 * on through a confluence, the largest river arriving there into the one
 * leaving it, so the two meet along one line across, and the one leaving widens
 * from the arrival's width over a few of its own; a lesser arrival settles to
 * the joined river's water and depth over as many of that river's widths, and
 * ends just inside its flood, just under it, where the course through is as
 * deep at its shores as in its middle. A bank on the inside of a
 * bend tighter than the river is wide is drawn short of the bend's centre, so
 * a ribbon never folds over itself. `RIBBON_FLOATS` a vertex, and 32-bit
 * indices.
 */
export function riverRibbons({ stations, segments }: RiverNetwork) {
  const count = stations.length / STATION;
  const joined = new Uint8Array(count);
  for (const segment of segments) joined[segment] = 1;
  const at = (k: number, axis: number) => stations[k * STATION + axis] ?? 0;
  const place = (k: number): Vec3 => [at(k, 0), at(k, 1), at(k, 2)];
  /** Metres between stations `j` and `k`, in a straight line. */
  const apart = (j: number, k: number) => R * length(sub(place(k), place(j)));
  /** Stations at one place — the reaches meeting at a confluence — share it. */
  const keyOf = (k: number) => place(k).join(',');
  const opens = (k: number) =>
    joined[k] === 1 && (k === 0 || joined[k - 1] !== 1);
  const closes = (k: number) => k > 0 && joined[k - 1] === 1 && joined[k] !== 1;
  // The course runs on through a confluence: a reach's last station leads to
  // the station after the leaving reach's first, which shares its place, and
  // that first station is led to from the largest arrival's next-to-last.
  const next = Int32Array.from({ length: count }, (_, k) =>
    joined[k] === 1 ? k + 1 : NONE,
  );
  const previous = Int32Array.from({ length: count }, (_, k) =>
    k > 0 && joined[k - 1] === 1 ? k - 1 : NONE,
  );
  const heads = new Map<string, number>();
  for (let k = 0; k < count; k += 1) if (opens(k)) heads.set(keyOf(k), k);
  const largest = new Map<string, number>();
  for (let k = 0; k < count; k += 1) {
    if (!closes(k) || !heads.has(keyOf(k))) continue;
    const known = largest.get(keyOf(k));
    if (known === undefined || at(known, 4) < at(k, 4))
      largest.set(keyOf(k), k);
  }
  /** The flow a station's ribbon is drawn for: below a confluence, eased up from the largest arrival's over a few widths, so the river widens rather than stepping. */
  const drawn = Float64Array.from({ length: count }, (_, k) => at(k, 4));
  /** How far a lesser arrival's station has settled into the river it joins, 0 to 1, and that river's water just under it and its middle's depth, which it settles to. */
  const settled = new Float64Array(count);
  const settledWater = new Float64Array(count);
  const settledDepth = new Float64Array(count);
  /**
   * How far a station of the course through a confluence pools, 0 to 1: its
   * water as deep at its shores as in its middle, so the lesser arrival ends
   * in water as deep as its own and the land alone draws the shore there.
   */
  const pooled = new Float64Array(count);
  const pool = (from: number, step: Int32Array, metres: number) => {
    for (let j = from, gone = 0; gone < metres; ) {
      const share = 1 - gone / metres;
      pooled[j] = Math.max(pooled[j] ?? 0, share * share * (3 - 2 * share));
      const further = step[j] ?? NONE;
      if (further === NONE) break;
      gone += apart(j, further);
      j = further;
    }
  };
  for (let k = 0; k < count; k += 1) {
    const head = heads.get(keyOf(k));
    if (!closes(k) || head === undefined) continue;
    const into = floodOf(at(head, 4));
    if (largest.get(keyOf(k)) === k) {
      next[k] = head + 1;
      previous[head] = k - 1;
      pool(k, previous, EASE_WIDTHS * into);
      pool(head, next, EASE_WIDTHS * into);
      const arriving = at(k, 4);
      const easing = EASE_WIDTHS * into;
      for (let j = head, gone = 0; gone < easing; ) {
        const share = gone / easing;
        drawn[j] =
          arriving + (at(j, 4) - arriving) * share * share * (3 - 2 * share);
        const further = next[j] ?? NONE;
        if (further === NONE) break;
        gone += apart(j, further);
        j = further;
      }
      continue;
    }
    // A lesser arrival's water and depth settle to the joined river's over a
    // few of its widths, so the two waters meet without a seam, and it ends at
    // its outermost station inside the joined river's flood, just under it.
    const settling = EASE_WIDTHS * into;
    for (let j = k, gone = 0; gone < settling; ) {
      const share = 1 - gone / settling;
      const settle = share * share * (3 - 2 * share);
      if (settle > (settled[j] ?? 0)) {
        settled[j] = settle;
        settledWater[j] = at(head, 3) - SINK;
        settledDepth[j] = channelDepth(at(head, 4));
      }
      const back = previous[j] ?? NONE;
      if (back === NONE) break;
      gone += apart(back, j);
      j = back;
    }
    let end = k;
    while (previous[end] !== NONE && apart(previous[end] ?? end, k) < into) {
      end = previous[end] ?? end;
    }
    next[end] = NONE;
    for (let j = end + 1; j <= k; j += 1) {
      previous[j] = NONE;
      next[j] = NONE;
    }
  }
  /**
   * The point `metres` along the course from `k`, by `step`, between the two
   * stations it falls between, so it slides as `k` does rather than leaping a
   * whole segment; the course's end where it is shorter.
   */
  const along = (k: number, step: Int32Array, metres: number): Vec3 => {
    let reached = k;
    let gone = 0;
    for (;;) {
      const further = step[reached] ?? NONE;
      if (further === NONE) return place(reached);
      const from = place(reached);
      const leg = apart(reached, further);
      if (gone + leg >= metres) {
        const share = leg > 0 ? (metres - gone) / leg : 0;
        return unit(sum(from, scaled(sub(place(further), from), share)));
      }
      gone += leg;
      reached = further;
    }
  };

  const vertices = new Float32Array(count * ACROSS * RIBBON_FLOATS);
  /** Stations opening a segment of the ribbon. */
  const opening: number[] = [];
  let down = 0;
  for (let k = 0; k < count; k += 1) {
    const before = previous[k] ?? NONE;
    const after = next[k] ?? NONE;
    if (before === NONE && after === NONE) continue;
    const p = place(k);
    if (opens(k)) down = 0;
    else down += apart(k - 1, k);
    const settle = settled[k] ?? 0;
    const deepShores = Math.max(settle, pooled[k] ?? 0);
    const water = at(k, 3) + ((settledWater[k] ?? 0) - at(k, 3)) * settle;
    const flow = drawn[k] ?? 0;
    const shore = floodOf(flow);
    // The bend over a stretch of the course as long as the river is wide
    // either side, so a bank on its inside never reaches past its centre
    // however closely the stations lie, and a sharp turn of course is
    // rounded over that stretch rather than mitred at one station.
    const back = along(k, previous, shore);
    const ahead = along(k, next, shore);
    const radius = R * bendRadius(back, p, ahead);
    const sideways = cross(p, sub(ahead, back));
    const across = sideways.map((x) => x / (length(sideways) || 1));
    const own = channelDepth(flow);
    const depth = own + ((settledDepth[k] ?? 0) - own) * settle;
    const channel = Math.min(riverWidth(flow) / 2 / shore, 1);
    // Which side the bend's centre lies on: toward the mean of the two ends.
    const inward = dot(sideways, sub(sub(back, p), sub(p, ahead)));
    const high = p.map((x) => Math.fround(x * (R + water)));
    const low = p.map((x, axis) => x * (R + water) - (high[axis] ?? 0));
    for (const [slot, side] of [-1, 0, 1].entries()) {
      const inside = side * inward > 0;
      const reach = inside ? Math.min(shore, INSIDE_BEND * radius) : shore;
      vertices.set(
        [
          ...high,
          ...low,
          ...across,
          side * reach,
          water,
          side === 0 ? depth : depth * deepShores,
          down,
          depth,
          channel,
        ],
        (ACROSS * k + slot) * RIBBON_FLOATS,
      );
    }
    if (joined[k] === 1 && after === k + 1) opening.push(k);
  }
  // The greatest river's segments come first, so the water it lays down is
  // in place before a lesser arrival, just under it, reaches it.
  opening.sort((j, k) => (drawn[k] ?? 0) - (drawn[j] ?? 0));
  const indices = new Uint32Array(opening.length * 12);
  for (const [n, k] of opening.entries()) {
    const a = ACROSS * k;
    const b = a + ACROSS;
    indices.set(
      [a, a + 1, b, b, a + 1, b + 1, a + 1, a + 2, b + 1, b + 1, a + 2, b + 2],
      n * 12,
    );
  }
  return { vertices, indices };
}
