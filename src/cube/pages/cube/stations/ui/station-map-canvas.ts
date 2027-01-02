import type { Point } from '@/scene/shared/lib/plane';

import {
  BOARD_NIB,
  measure,
  paintStrokes,
  type Script,
  strokes,
} from '@/cube/shared/lettering';
import { WALK_SPEED } from '@/cube/shared/lib/body';
import { cssHex } from '@/cube/shared/lib/colour';
import { stationDyes, stationLook } from '@/cube/entities/theme';
import { CHARTED, LINE_INKS, REGION, type Stop } from '@/cube/entities/world';

import { stationMap } from '../lib/station-map';

/** The texture, in pixels, and its parts: the frame, the head with the name, the foot with the key. */
const WIDE = 1024;
const TALL = 768;
const FRAME = 14;
const HEAD = 104;
const FOOT = 76;
/** From one crossroads to the next. */
const SQUARE = {
  wide: (WIDE - 2 * FRAME) / (2 * CHARTED.east + 1.3),
  tall: (TALL - FRAME - HEAD - FOOT) / (2 * CHARTED.south + 1.1),
};
/** Where the station the map hangs in is: a little up and to the left of the middle, names being written to the right of their marks and under them. */
const OWN_MARK = {
  x: FRAME + (CHARTED.east + 0.45) * SQUARE.wide,
  y: HEAD + (CHARTED.south + 0.42) * SQUARE.tall,
};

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

/** How thick a line is drawn, and how far from a corner it starts to turn. */
const LINE = 11;
const TURN = 22;
/** The height of letters: the name over the map, those on it, and the key's. */
const CAPS = { head: 50, mark: 23, key: 22 };

/** How many minutes a walk from one crossroads to the next takes. */
const MINUTES = Math.round(REGION / WALK_SPEED / 60);

const pixelOf = ([east, south]: readonly [number, number]): Point => ({
  x: OWN_MARK.x + east * SQUARE.wide,
  y: OWN_MARK.y + south * SQUARE.tall,
});

/** `from` or, where that is farther, the point `by` pixels from `corner` toward it. */
function shortOf(corner: Point, from: Point, by: number): Point {
  const far = Math.hypot(from.x - corner.x, from.y - corner.y);
  const share = far === 0 ? 0 : Math.min(1, by / far);
  return {
    x: corner.x + (from.x - corner.x) * share,
    y: corner.y + (from.y - corner.y) * share,
  };
}

/** The map of `station` lettered in `script`, as a canvas to upload. */
export function drawStationMap(script: Script, station: Stop): OffscreenCanvas {
  const canvas = new OffscreenCanvas(WIDE, TALL);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('No 2D canvas to draw a map on');
  const [, dark, bright] = stationDyes(stationLook(station.seed));
  const { bends, stations } = stationMap(station);

  const write = (
    text: string,
    cap: number,
    colour: number,
    at: Point,
  ): void => {
    paintStrokes(context, strokes(text, script), {
      leftPixel: at.x,
      baseline: at.y,
      pixelsPerUnit: cap,
      nibPixels: cap * BOARD_NIB,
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
  const mark = ({ x, y }: Point, isHere: boolean, isChange: boolean): void => {
    const radius = isChange ? 12 : 8;
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    context.fillStyle = cssHex(isHere ? LINE_DYES[0] : PAPER);
    context.fill();
    context.lineWidth = 5;
    context.strokeStyle = cssHex(INK);
    context.stroke();
    if (!isHere) return;
    context.beginPath();
    context.arc(x, y, radius + 9, 0, 2 * Math.PI);
    context.lineWidth = 4;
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
  context.rect(FRAME, HEAD, WIDE - 2 * FRAME, TALL - HEAD - FOOT);
  context.clip();
  for (let by = -CHARTED.east - 1; by <= CHARTED.east + 1; by += 1) {
    const { x, y } = pixelOf([by, by]);
    line(
      [
        { x, y: 0 },
        { x, y: TALL },
      ],
      2,
      RULED,
    );
    line(
      [
        { x: 0, y },
        { x: WIDE, y },
      ],
      2,
      RULED,
    );
  }
  for (const { inkNumber, from, via, to } of bends) {
    const corner = pixelOf(via);
    const [start, end] = [pixelOf(from), pixelOf(to)];
    const turn = shortOf(corner, start, TURN);
    context.lineWidth = LINE;
    context.lineCap = 'round';
    context.strokeStyle = cssHex(LINE_DYES[inkNumber] ?? INK);
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.lineTo(turn.x, turn.y);
    const after = shortOf(corner, end, TURN);
    context.quadraticCurveTo(corner.x, corner.y, after.x, after.y);
    context.lineTo(end.x, end.y);
    context.stroke();
  }
  for (const { on, isHere, isChange } of stations)
    mark(pixelOf(on), isHere, isChange);
  for (const { name, on } of stations) {
    const { x, y } = pixelOf(on);
    const [own = '', kind = ''] = name.split(' ');
    write(own, CAPS.mark, INK, { x: x + 15, y: y + 15 + CAPS.mark });
    write(kind, CAPS.mark, INK, { x: x + 15, y: y + 23 + 2 * CAPS.mark });
  }
  context.restore();

  const key = TALL - FRAME - (FOOT - FRAME) / 2;
  const baseline = key + CAPS.key / 2;
  mark({ x: 60, y: key }, true, false);
  write('YOU ARE HERE', CAPS.key, INK, { x: 92, y: baseline });
  const scale = WIDE / 2 + 20;
  line(
    [
      { x: scale, y: key },
      { x: scale + SQUARE.wide, y: key },
    ],
    4,
    INK,
  );
  for (const x of [scale, scale + SQUARE.wide])
    line(
      [
        { x, y: key - 9 },
        { x, y: key + 9 },
      ],
      4,
      INK,
    );
  write(`${String(MINUTES)} MIN ON FOOT`, CAPS.key, INK, {
    x: scale + SQUARE.wide + 24,
    y: baseline,
  });
  return canvas;
}
