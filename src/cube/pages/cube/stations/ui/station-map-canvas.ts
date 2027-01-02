import type { Point } from '@/scene/shared/lib/plane';

import {
  BOARD_NIB,
  measure,
  paintStrokes,
  type Script,
  scriptOfLine,
  strokes,
} from '@/cube/shared/lettering';
import { colourBetween, cssHex, hex, toHex } from '@/cube/shared/lib/colour';
import { stationDyes, stationLook } from '@/cube/entities/theme';
import {
  type Chart,
  isCircleInk,
  LINE_INKS,
  type Stop,
} from '@/cube/entities/world';

import { mapNames } from '../lib/map-names';
import {
  type Marked,
  type OnMap,
  stationMap,
  type Way,
} from '../lib/station-map';

/** The texture, in pixels, and its parts: the frame, the head with the name, the foot with the key. */
const WIDE = 1024;
const TALL = 768;
const FRAME = 14;
const HEAD = 104;
const FOOT = 76;
/** What is between those, which the lines are drawn on. */
const SHEET = {
  left: FRAME,
  top: HEAD,
  right: WIDE - FRAME,
  bottom: TALL - FOOT,
} as const;

const PAPER = 0xe4_de_cc;
const RULED = 0xcf_c8_b3;
export const MAP_INK = 0x1d_1b_18;
/** The lines' colours, `LINE_INKS` of them: those from town to town first, and circle lines' last. */
export const LINE_DYES = [
  0xb3_26_2b, 0x1f_4f_a0, 0x2a_7a_3f, 0xd0_78_1a, 0x6c_3a_8c, 0x1b_8a_90,
  0x7a_4a_2b, 0xc0_57_8e, 0x85_86_1e, 0x66_6a_72, 0xf2_bd_1d, 0x86_cb_ea,
] as const;
if (LINE_DYES.length !== LINE_INKS)
  throw new RangeError('Not a colour to a line');

/** How much of the paper shows through the lines a map is not for, and through their stations. */
const PALE = 0.36;

/** How thick a line is drawn, how far from a corner it starts to turn, and how big the marks on it are, where a square of the map is `ROOMY` pixels or more; on a smaller one they shrink with it, down to `SMALLEST` of that. */
const LINE = 11;
/** How much of a circle line's thickness is its dark edges, and how much thicker than any other that makes it. */
const EDGED = 5;
const TURN = 22;
const MARK = { plain: 8, change: 12, rim: 5 } as const;
const ROOMY = 64;
const SMALLEST = 0.6;
/** The height of letters: the name over the map, the key's, and a ride's minutes, the least of them too. */
const CAPS = { head: 50, key: 22, ride: 19, leastRide: 13 };
/** How far about a letter on the map the paper is clean, as a share of its height. */
const HALO = 0.5;

/** `from` or, where that is farther, the point `by` pixels from `corner` toward it. */
function shortOf(corner: Point, from: Point, by: number): Point {
  const far = Math.hypot(from.x - corner.x, from.y - corner.y);
  const share = far === 0 ? 0 : Math.min(1, by / far);
  return {
    x: corner.x + (from.x - corner.x) * share,
    y: corner.y + (from.y - corner.y) * share,
  };
}

/** A way past a crossroads as it is drawn, in pixels: straight as far as `turn`, and straight again from `after`, the corner between them rounded. */
type Turned = Record<'start' | 'turn' | 'corner' | 'after' | 'end', Point>;

/** The middle of that corner. */
const middleOf = ({ turn, corner, after }: Turned): Point => ({
  x: (turn.x + 2 * corner.x + after.x) / 4,
  y: (turn.y + 2 * corner.y + after.y) / 4,
});

/** The map `chart` of a platform of `station` lettered in `script`, as a canvas to upload. */
export function drawStationMap(
  script: Script,
  station: Stop,
  chart: Chart,
): OffscreenCanvas {
  const canvas = new OffscreenCanvas(WIDE, TALL);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('No 2D canvas to draw a map on');
  const [, dark, bright] = stationDyes(stationLook(station.seed));
  const { squares, bends, rides, stations } = stationMap(station, chart);
  const square = {
    wide: (SHEET.right - SHEET.left) / squares.wide,
    tall: (SHEET.bottom - SHEET.top) / squares.tall,
  };
  const pixelOf = ([east, south]: OnMap): Point => ({
    x: SHEET.left + east * square.wide,
    y: SHEET.top + south * square.tall,
  });
  const scale = Math.min(
    1,
    Math.max(SMALLEST, Math.min(square.wide, square.tall) / ROOMY),
  );
  const turned = ({ from, via, to }: Way): Turned => {
    const [start, corner, end] = [pixelOf(from), pixelOf(via), pixelOf(to)];
    return {
      start,
      turn: shortOf(corner, start, scale * TURN),
      corner,
      after: shortOf(corner, end, scale * TURN),
      end,
    };
  };
  const shade = (colour: number, isOfLine: boolean): number =>
    isOfLine ? colour : toHex(colourBetween(hex(colour), hex(PAPER), PALE));

  const wideOf = (text: string, line = text): number =>
    measure(text, scriptOfLine(script, line));
  const write = (
    text: string,
    cap: number,
    colour: number,
    at: Point,
    nib = BOARD_NIB,
    line = text,
  ): void => {
    paintStrokes(context, strokes(text, scriptOfLine(script, line)), {
      leftPixel: at.x,
      baseline: at.y,
      pixelsPerUnit: cap,
      nibPixels: cap * nib,
      inkColour: cssHex(colour),
    });
  };
  /** A ride's minutes, the paper about them breaking the line they are on; `nth` of them all. */
  const writeRide = (
    minutes: number,
    cap: number,
    at: Point,
    nth: number,
  ): void => {
    const text = String(minutes);
    const one = `ride/${String(nth)}`;
    const start = {
      x: at.x - (wideOf(text, one) * cap) / 2,
      y: at.y + cap / 2,
    };
    write(text, cap, PAPER, start, BOARD_NIB + HALO, one);
    write(text, cap, MAP_INK, start, BOARD_NIB, one);
  };
  const line = (
    points: readonly Point[],
    wide: number,
    colour: number,
  ): void => {
    context.lineWidth = wide;
    context.lineCap = 'round';
    context.strokeStyle = cssHex(colour);
    context.beginPath();
    for (const { x, y } of points) context.lineTo(x, y);
    context.stroke();
  };
  /** How big a mark is, its rim left out. */
  const radiusOf = (isChange: boolean): number =>
    scale * (isChange ? MARK.change : MARK.plain);
  const disc = ({ x, y }: Point, radius: number): void => {
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
  };
  const mark = (at: Point, { isHere, isChange, isOfLine }: Marked): void => {
    const radius = radiusOf(isChange);
    disc(at, radius);
    context.fillStyle = cssHex(isHere ? LINE_DYES[0] : PAPER);
    context.fill();
    context.lineWidth = scale * MARK.rim;
    context.strokeStyle = cssHex(shade(MAP_INK, isOfLine));
    context.stroke();
    if (!isHere) return;
    disc(at, radius + scale * 9);
    context.lineWidth = scale * 4;
    context.strokeStyle = cssHex(LINE_DYES[0]);
    context.stroke();
  };

  context.fillStyle = cssHex(bright);
  context.fillRect(0, 0, WIDE, TALL);
  context.fillStyle = cssHex(PAPER);
  context.fillRect(FRAME, HEAD, WIDE - 2 * FRAME, TALL - FRAME - HEAD);
  context.fillStyle = cssHex(dark);
  context.fillRect(FRAME, FRAME, WIDE - 2 * FRAME, HEAD - FRAME);

  const wide = wideOf(station.name);
  const cap = Math.min(CAPS.head, (WIDE - 6 * FRAME) / wide);
  write(station.name, cap, bright, {
    x: (WIDE - wide * cap) / 2,
    y: (FRAME + HEAD + cap) / 2,
  });

  context.save();
  context.beginPath();
  context.rect(
    SHEET.left,
    SHEET.top,
    SHEET.right - SHEET.left,
    SHEET.bottom - SHEET.top,
  );
  context.clip();
  for (let by = 1; by < squares.wide; by += 1) {
    const { x } = pixelOf([by, 0]);
    line(
      [
        { x, y: SHEET.top },
        { x, y: SHEET.bottom },
      ],
      2,
      RULED,
    );
  }
  for (let by = 1; by < squares.tall; by += 1) {
    const { y } = pixelOf([0, by]);
    line(
      [
        { x: SHEET.left, y },
        { x: SHEET.right, y },
      ],
      2,
      RULED,
    );
  }
  const bent = (way: Way, thick: number, colour: number): void => {
    const { start, turn, corner, after, end } = turned(way);
    context.lineWidth = scale * thick;
    context.lineCap = 'round';
    context.strokeStyle = cssHex(colour);
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.lineTo(turn.x, turn.y);
    context.quadraticCurveTo(corner.x, corner.y, after.x, after.y);
    context.lineTo(end.x, end.y);
    context.stroke();
  };
  for (const along of Map.groupBy(bends, (bend) => bend.isOfLine).values()) {
    for (const { inkNumber, isOfLine, ...way } of along)
      if (isCircleInk(inkNumber))
        bent(way, LINE + EDGED, shade(MAP_INK, isOfLine));
    for (const { inkNumber, isOfLine, ...way } of along)
      bent(way, LINE, shade(LINE_DYES[inkNumber] ?? MAP_INK, isOfLine));
  }
  const rideCap = Math.max(CAPS.leastRide, scale * CAPS.ride);
  const timed = rides.map(({ minutes, ...way }) => {
    const { x, y } = middleOf(turned(way));
    // Two stations one above the other may leave no room between their marks.
    const isTight = stations.some(({ on, isChange }) => {
      const at = pixelOf(on);
      const gap = Math.hypot(at.x - x, at.y - y) - radiusOf(isChange);
      return gap < 0.8 * rideCap;
    });
    const aside = isTight ? (scale * LINE) / 2 + 0.8 * rideCap : 0;
    return { minutes, x: x - aside, y };
  });
  for (const [nth, { minutes, ...at }] of timed.entries())
    writeRide(minutes, rideCap, at, nth);
  for (const one of stations) mark(pixelOf(one.on), one);
  const names = mapNames({
    sheet: [SHEET.left, SHEET.top, SHEET.right, SHEET.bottom],
    dots: [
      ...stations
        .toSorted((a, b) => Number(b.isHere) - Number(a.isHere))
        .map(({ name, isOfLine, isHere, isChange, on }) => ({
          name,
          isOfLine,
          // Of the other lines, the stations one changes at.
          isNamed: isOfLine || isChange,
          ...pixelOf(on),
          radius: radiusOf(isChange) + scale * (isHere ? 11 : MARK.rim / 2),
        })),
      // Names keep off the minutes as off a mark, but may stand right by them.
      ...timed.map(({ minutes, x, y }) => ({
        name: String(minutes),
        isOfLine: false,
        isNamed: false,
        x,
        y,
        radius: 0.7 * rideCap,
      })),
    ],
    lines: bends.flatMap(({ isOfLine, from, via, to }) =>
      [from, to].map((end) => ({
        isOfLine,
        between: [pixelOf(via), pixelOf(end)] as const,
      })),
    ),
    lineThick: scale * LINE,
    measure: (text) => wideOf(text),
  });
  for (const { isOfLine, capital, written } of names) {
    for (const row of written) {
      write(row.text, capital, PAPER, row, BOARD_NIB + HALO);
      write(row.text, capital, shade(MAP_INK, isOfLine), row);
    }
  }
  context.restore();

  const key = TALL - FRAME - (FOOT - FRAME) / 2;
  const baseline = key + CAPS.key / 2;
  mark({ x: 60, y: key }, { isHere: true, isChange: false, isOfLine: true });
  write('YOU ARE HERE', CAPS.key, MAP_INK, { x: 92, y: baseline });
  // A ride as the map has it, between two stations.
  const [from, to] = [WIDE / 2 - 20, WIDE / 2 + 90].map((x) => ({ x, y: key }));
  const ownInk = bends.find(({ isOfLine }) => isOfLine)?.inkNumber ?? 0;
  if (from === undefined || to === undefined) return canvas;
  if (isCircleInk(ownInk)) line([from, to], LINE + EDGED, MAP_INK);
  line([from, to], LINE, LINE_DYES[ownInk] ?? MAP_INK);
  writeRide(
    rides[0]?.minutes ?? 1,
    CAPS.key,
    { x: (from.x + to.x) / 2, y: key },
    timed.length,
  );
  for (const at of [from, to])
    mark(at, { isHere: false, isChange: false, isOfLine: true });
  write('MIN BY TRAIN', CAPS.key, MAP_INK, { x: to.x + 28, y: baseline });
  return canvas;
}
