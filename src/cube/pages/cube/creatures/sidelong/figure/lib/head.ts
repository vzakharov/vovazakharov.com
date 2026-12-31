import { lerp } from '@/scene/shared/lib/ease';

import type { Quad, Vec3 } from '@/cube/entities/world';
import { panel } from '@/cube/features/happenings';

import { DRAWN_FACE, DRAWN_NECK, PEN_INKS, PEN_LINE } from './drawn';
import { barePaper, type Page, paired, penLine, ringed } from './pen';

/** How its neck goes. */
type Necked = {
  /** How far it has straightened: 0 folded in the sack, 1 up out of it. */
  neck: number;
  /** The head's nod off its line, in radians. */
  nodding: number;
};

/** What it does with its neck and its face. */
export type Bearing = Necked & {
  /** The head's turn on its neck, in radians. */
  faceTurn: number;
  /** How far its eyes are shut. */
  closed: number;
  /** Where they look along the face, -1 to 1 to its left. */
  glancing: number;
  /** How much wider than drawn the mouth stands. */
  grinning: number;
};

/** All of that, and how wide its eyes are of themselves, 0 a pen's stroke and 1 round. */
export type Mien = Bearing & { wideEyed: number };

type Flat = readonly [right: number, up: number];

/** How far up out of the sack the neck stretches beyond how it is drawn. */
const STRETCH = 0.42;

/** Where the chin is with the neck `neck` of the way straight, the points up to it, and which way the crown is. */
function necked({ neck, nodding: nod }: Necked) {
  const long = 1 + STRETCH * neck;
  const lean = DRAWN_NECK.lean * (1 - neck);
  /** The bend, taken in three. */
  const bend = (Math.PI / 2 + lean) * (1 - neck);
  const [right, down] = DRAWN_NECK.from;
  let at: Flat = [right, -down];
  let way = -lean;
  const points: Flat[] = [at];
  const on = (far: number) => {
    at = [at[0] + far * Math.sin(way), at[1] + far * Math.cos(way)];
    points.push(at);
  };
  on(DRAWN_NECK.up * long * 0.93);
  way += bend / 3;
  on(DRAWN_NECK.up * long * 0.07);
  way += bend / 3;
  on(DRAWN_NECK.up * long * 0.07);
  way += bend / 3;
  on(DRAWN_NECK.on * long);
  return { points, chin: at, way: way + nod };
}

const RIM_SIDES = 14;
const turnsAbout = Array.from(
  { length: RIM_SIDES },
  (_, nth) => (nth / RIM_SIDES) * 2 * Math.PI,
);

/** How far the face stands out of its circle, `far` from its middle. */
const bulge = (far: number): number =>
  far < 95 ? 58 - (13 * far) / 95 : (45 * (DRAWN_FACE.radius - far)) / 35;

/** A point of the head: up the face from its middle, across it, and out of it. */
type OnHead = (up: number, across: number, out: number) => Vec3;

/** How far a stroke goes before it is bent to the face again, which would else swallow the middle of a long one. */
const BENDS_EVERY = 34;

/** A flat stroke on the face from `a` to `b`, bent to it. */
function stroke(
  { room, at }: Page,
  head: OnHead,
  [a, b]: readonly [Flat, Flat],
): Quad[] {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [x, y] = [
    ((b[1] - a[1]) / long) * PEN_LINE * 0.6,
    (-(b[0] - a[0]) / long) * PEN_LINE * 0.6,
  ];
  const on = (up: number, across: number) =>
    at(head(up, across, bulge(Math.hypot(up, across)) + 6));
  const bends = Math.ceil(long / BENDS_EVERY);
  const across = Array.from({ length: bends + 1 }, (_, nth) => {
    const [p, q] = [
      lerp(a[0], b[0], nth / bends),
      lerp(a[1], b[1], nth / bends),
    ];
    return [on(p + x, q + y), on(p - x, q - y)] as const;
  });
  return paired(across).map(([[c, d], [e, f]]) =>
    panel(room, [c, e, f, d], { stuff: 'plastic', tint: PEN_INKS.face }),
  );
}

/** One of its eyes, the stroke it was drawn as grown round, and a glint in it where it looks. */
function eyeOf(
  { room, at }: Page,
  head: OnHead,
  [up, across]: Flat,
  { wideEyed: eyes, closed: shut, glancing: look }: Mien,
): Quad[] {
  const { long, lean } = DRAWN_FACE.eye;
  const tall = lerp((long / 2) * (1 + 0.15 * eyes), 5, shut);
  const wide = lerp(lerp(PEN_LINE * 0.6, 21, eyes), 20, shut);
  const [cos, sin] = [Math.cos(lean * (1 - eyes)), Math.sin(lean * (1 - eyes))];
  const oval = (
    [x, y]: Flat,
    [halfUp, halfAcross]: Flat,
    out: number,
    tint: number,
  ): Quad[] => {
    const point = (angle: number) => {
      const u = x + halfUp * Math.sin(angle);
      const v = y - halfAcross * Math.cos(angle);
      const p = up + u * cos - v * sin;
      const q = across + u * sin + v * cos;
      return at(head(p, q, bulge(Math.hypot(up, across)) + out));
    };
    const [a, b, c, d, e, f] = [0, 1, 2, 3, 4, 5].map((nth) =>
      point((nth * Math.PI) / 3),
    );
    if (!a || !b || !c || !d || !e || !f) return [];
    return [
      panel(room, [a, b, c, d], { stuff: 'plastic', tint }),
      panel(room, [d, e, f, a], { stuff: 'plastic', tint }),
    ];
  };
  const glint = 8 * eyes * (1 - shut);
  return [
    ...oval([0, 0], [tall, wide], 7, PEN_INKS.face),
    ...(glint < 1
      ? []
      : oval([7, 9 * look], [glint, glint * 0.8], 10, PEN_INKS.bare)),
  ];
}

/** Its neck, and its face at the end of that. */
export function headOf(page: Page, mien: Mien): Quad[] {
  const { points, chin, way } = necked(mien);
  /** The crown's way and the way across the face, on the picture. */
  const [sin, cos] = [Math.sin(way), Math.cos(way)];
  const [turnCos, turnSin] = [Math.cos(mien.faceTurn), Math.sin(mien.faceTurn)];
  const middle: Flat = [
    chin[0] + sin * DRAWN_FACE.radius,
    chin[1] + cos * DRAWN_FACE.radius,
  ];
  const head: OnHead = (up, across, out) => {
    const [side, ahead] = [
      across * turnCos - out * turnSin,
      out * turnCos + across * turnSin,
    ];
    return [
      middle[0] + up * sin - side * cos,
      -(middle[1] + up * cos + side * sin),
      ahead,
    ];
  };
  const ring = (radius: number, out: number): Vec3[] =>
    turnsAbout.map((turn) =>
      head(radius * Math.cos(turn), radius * Math.sin(turn), out),
    );
  const rim = ring(DRAWN_FACE.radius, 0);
  const shell = (way_: 1 | -1): Quad[] => {
    const inner = ring(95, 45 * way_);
    const top = head(0, 0, 58 * way_);
    return ringed(
      rim.map((edge, nth) => [edge, inner[nth] ?? edge] as const),
    ).flatMap(([[a, c], [b, d]]) =>
      way_ === 1
        ? [
            ...barePaper(page, [a, b, d, c]),
            ...barePaper(page, [c, d, top, top]),
          ]
        : [
            ...barePaper(page, [b, a, c, d]),
            ...barePaper(page, [d, c, top, top]),
          ],
    );
  };
  const open = ([up, across]: Flat): Flat => [
    up < -45 ? up - 8 * mien.grinning : up + 6 * mien.grinning,
    across * (1 + 0.05 * mien.grinning),
  ];
  const strokes = [DRAWN_FACE.lips, DRAWN_FACE.teeth].flatMap((way_) =>
    way_.slice(1).map((to, nth) => [open(way_[nth] ?? to), open(to)] as const),
  );
  const [first] = DRAWN_FACE.eyes;
  const half = DRAWN_NECK.wide / 2;
  /** The two lines of the neck, and the paper between them and round behind. */
  const sides = points.map(([x, y], nth) => {
    const [px, py] = points[Math.max(0, nth - 1)] ?? [x, y];
    const [nx, ny] = points[Math.min(points.length - 1, nth + 1)] ?? [x, y];
    const long = Math.hypot(nx - px, ny - py);
    const [dx, dy] = [((ny - py) / long) * half, (-(nx - px) / long) * half];
    return {
      left: [x - dx, -(y - dy), 0] as const,
      right: [x + dx, -(y + dy), 0] as const,
      fore: [x, -y, half] as const,
      hind: [x, -y, -half] as const,
    };
  });
  return [
    ...sides.slice(1).flatMap((to, nth) => {
      const from = sides[nth] ?? to;
      return [
        ...barePaper(page, [from.left, from.fore, to.fore, to.left]),
        ...barePaper(page, [from.fore, from.right, to.right, to.fore]),
        ...barePaper(page, [from.right, from.hind, to.hind, to.right]),
        ...barePaper(page, [from.hind, from.left, to.left, to.hind]),
      ];
    }),
    ...penLine(
      page,
      sides.map(({ left }) => left),
    ),
    ...penLine(
      page,
      sides.map(({ right }) => right),
    ),
    ...shell(1),
    ...shell(-1),
    ...penLine(page, [...rim, ...rim.slice(0, 1)], 'face'),
    ...strokes.flatMap((ends) => stroke(page, head, ends)),
    // One of its eyes was drawn on from a tooth.
    ...stroke(page, head, [
      open(DRAWN_FACE.runOn),
      [first[0] - 14, first[1] - 5],
    ]),
    ...DRAWN_FACE.eyes.flatMap((eye) => eyeOf(page, head, eye, mien)),
  ];
}
