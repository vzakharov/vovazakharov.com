import type { Point } from '@/scene/shared/lib/plane';

import {
  BOARD_NIB,
  measure,
  paintStrokes,
  type Script,
  strokes,
} from '@/cube/shared/lettering';
import { WALK_SPEED } from '@/cube/shared/lib/body';
import { colourBetween, cssHex, hex, toHex } from '@/cube/shared/lib/colour';
import { stationDyes, stationLook } from '@/cube/entities/theme';
import {
  type Chart,
  LINE_INKS,
  REGION,
  type Stop,
} from '@/cube/entities/world';

import { mapNames } from '../lib/map-names';
import { type Marked, type OnMap, stationMap } from '../lib/station-map';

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
const INK = 0x1d_1b_18;
/** The lines' colours, `LINE_INKS` of them: those from town to town first. */
export const LINE_DYES = [
  0xb3_26_2b, 0x1f_4f_a0, 0x2a_7a_3f, 0xd0_78_1a, 0x6c_3a_8c, 0x1b_8a_90,
  0x7a_4a_2b, 0xc0_57_8e, 0x85_86_1e, 0x66_6a_72,
] as const;
if (LINE_DYES.length !== LINE_INKS)
  throw new RangeError('Not a colour to a line');

/** How much of the paper shows through the lines a map is not for, and through their stations. */
const PALE = 0.36;

/** How thick a line is drawn, how far from a corner it starts to turn, and how big the marks on it are, where a square of the map is `ROOMY` pixels or more; on a smaller one they shrink with it, down to `SMALLEST` of that. */
const LINE = 11;
const TURN = 22;
const MARK = { plain: 8, change: 12, rim: 5 } as const;
const ROOMY = 64;
const SMALLEST = 0.6;
/** The height of letters: the name over the map, and the key's. */
const CAPS = { head: 50, key: 22 };
/** How far about a letter on the map the paper is clean, as a share of its height. */
const HALO = 0.5;

/** How many minutes a walk from one crossroads to the next takes. */
const MINUTES = Math.round(REGION / WALK_SPEED / 60);

/** `from` or, where that is farther, the point `by` pixels from `corner` toward it. */
function shortOf(corner: Point, from: Point, by: number): Point {
  const far = Math.hypot(from.x - corner.x, from.y - corner.y);
  const share = far === 0 ? 0 : Math.min(1, by / far);
  return {
    x: corner.x + (from.x - corner.x) * share,
    y: corner.y + (from.y - corner.y) * share,
  };
}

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
  const { squares, bends, stations } = stationMap(station, chart);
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
  const shade = (colour: number, isOfLine: boolean): number =>
    isOfLine ? colour : toHex(colourBetween(hex(colour), hex(PAPER), PALE));

  const write = (
    text: string,
    cap: number,
    colour: number,
    at: Point,
    nib = BOARD_NIB,
  ): void => {
    paintStrokes(context, strokes(text, script), {
      leftPixel: at.x,
      baseline: at.y,
      pixelsPerUnit: cap,
      nibPixels: cap * nib,
      inkColour: cssHex(colour),
    });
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
    context.strokeStyle = cssHex(shade(INK, isOfLine));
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

  const wide = measure(station.name, script);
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
  for (const { inkNumber, isOfLine, from, via, to } of bends) {
    const corner = pixelOf(via);
    const [start, end] = [pixelOf(from), pixelOf(to)];
    const turn = shortOf(corner, start, scale * TURN);
    context.lineWidth = scale * LINE;
    context.lineCap = 'round';
    context.strokeStyle = cssHex(shade(LINE_DYES[inkNumber] ?? INK, isOfLine));
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.lineTo(turn.x, turn.y);
    const after = shortOf(corner, end, scale * TURN);
    context.quadraticCurveTo(corner.x, corner.y, after.x, after.y);
    context.lineTo(end.x, end.y);
    context.stroke();
  }
  for (const one of stations) mark(pixelOf(one.on), one);
  const names = mapNames({
    sheet: [SHEET.left, SHEET.top, SHEET.right, SHEET.bottom],
    dots: stations
      .toSorted((a, b) => Number(b.isHere) - Number(a.isHere))
      .map(({ name, isOfLine, isHere, isChange, on }) => ({
        name,
        isOfLine,
        // Of the other lines, the stations one changes at.
        isNamed: isOfLine || isChange,
        ...pixelOf(on),
        radius: radiusOf(isChange) + scale * (isHere ? 11 : MARK.rim / 2),
      })),
    lines: bends.flatMap(({ isOfLine, from, via, to }) =>
      [from, to].map((end) => ({
        isOfLine,
        between: [pixelOf(via), pixelOf(end)] as const,
      })),
    ),
    lineThick: scale * LINE,
    measure: (text) => measure(text, script),
  });
  for (const { isOfLine, capital, written } of names) {
    for (const row of written) {
      write(row.text, capital, PAPER, row, BOARD_NIB + HALO);
      write(row.text, capital, shade(INK, isOfLine), row);
    }
  }
  context.restore();

  const key = TALL - FRAME - (FOOT - FRAME) / 2;
  const baseline = key + CAPS.key / 2;
  mark({ x: 60, y: key }, { isHere: true, isChange: false, isOfLine: true });
  write('YOU ARE HERE', CAPS.key, INK, { x: 92, y: baseline });
  // A square of the map, as it is ruled.
  const ruled = { x: WIDE / 2 + 20, side: 30 };
  context.lineWidth = 3;
  context.strokeStyle = cssHex(INK);
  context.strokeRect(ruled.x, key - ruled.side / 2, ruled.side, ruled.side);
  write(`${String(MINUTES)} MIN ON FOOT`, CAPS.key, INK, {
    x: ruled.x + ruled.side + 18,
    y: baseline,
  });
  return canvas;
}
