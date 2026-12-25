import { type Canvas, canvasOf, inkAt, type Span, speckle } from '../../canvas';
import { SLOT } from '../../colour';
import type { Part, Point } from '../model/parts';

/** Whether a point is in a part that is a shape. */
function covers(part: Part, x: number, y: number, thinnest: number): boolean {
  switch (part.form) {
    case 'oval': {
      const across = (x - part.middle[0]) / part.reach[0];
      const down = (y - part.middle[1]) / part.reach[1];
      return across * across + down * down <= 1;
    }
    case 'limb': {
      const [fx, fy] = part.from;
      const [dx, dy] = [part.to[0] - fx, part.to[1] - fy];
      const long = dx * dx + dy * dy;
      const along =
        long === 0
          ? 0
          : Math.max(0, Math.min(1, ((x - fx) * dx + (y - fy) * dy) / long));
      const [gx, gy] = [x - fx - dx * along, y - fy - dy * along];
      const thick = Math.max(part.thick, thinnest);
      return gx * gx + gy * gy <= thick * thick;
    }
    case 'poly': {
      let inside = false;
      let [px, py] = part.points.at(-1) ?? [0, 0];
      for (const [qx, qy] of part.points) {
        if (qy > y !== py > y && x < ((px - qx) * (y - qy)) / (py - qy) + qx) {
          inside = !inside;
        }
        [px, py] = [qx, qy];
      }
      return inside;
    }
    case 'mottle': {
      const column = Math.floor((Math.abs(x) + 0.001) / part.grain);
      const row = Math.floor((y + 2) / part.grain);
      return speckle(column, row, part.seed) < part.chance;
    }
    case 'bead': {
      return false;
    }
    default: {
      throw new TypeError(`Not a part: ${String(part satisfies never)}`);
    }
  }
}

/** The corners of the least box round a part that is a shape, on the drawing; null where it may be anywhere. */
function cornersOf(part: Part, thinnest: number): Point[] | null {
  const round = (points: readonly Point[], x: number, y = x): Point[] => {
    const xs = points.map(([across]) => across);
    const ys = points.map(([, down]) => down);
    const [left, right] = [Math.min(...xs) - x, Math.max(...xs) + x];
    const [top, foot] = [Math.min(...ys) - y, Math.max(...ys) + y];
    return [
      [left, top],
      [right, top],
      [right, foot],
      [left, foot],
    ];
  };
  switch (part.form) {
    case 'oval': {
      return round([part.middle], ...part.reach);
    }
    case 'limb': {
      return round([part.from, part.to], Math.max(part.thick, thinnest));
    }
    case 'poly': {
      return round(part.points, 0);
    }
    case 'mottle':
    case 'bead': {
      return null;
    }
    default: {
      throw new TypeError(`Not a part: ${String(part satisfies never)}`);
    }
  }
}

/** Where `size` dots begin about `middle` of `span`: as far from the left on the left as from the right on the right. */
function beginning(middle: number, size: number, span: number): number {
  const right = middle >= span / 2;
  const from = (right ? middle : span - middle) - size / 2;
  const rounded = Math.floor(from + 0.5);
  return right ? rounded : span - size - rounded;
}

/** How many dots a bead of `dots` is on a picture `span` dots long, evenly about the middle where it is there. */
function beadSpan(dots: number, middle: number, span: number): number {
  const size = Math.max(1, Math.round((dots * span) / 13));
  const isCentred = Math.abs(middle - span / 2) < 0.01;
  return isCentred && (span - size) % 2 !== 0 ? size + 1 : size;
}

type Drawing = Span & {
  /** How far it is turned from pointing right, in radians. */
  turn: number;
  /** Dots kept free all round it. */
  margin: number;
};

/** `parts` in dots: slots of inks, 0 where there is nothing. */
export function rastered(
  parts: readonly Part[],
  { wide, tall, turn, margin }: Drawing,
): Canvas {
  const canvas = canvasOf(wide, tall);
  const { dots } = canvas;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const across = (wide - margin * 2) / 2;
  const down = (tall - margin * 2) / 2;
  const thinnest = 0.52 / Math.min(across, down);
  /** The first of the dots and the last along `span` that `points`, their middle's places, may be over. */
  const within = (
    points: readonly number[],
    span: number,
  ): [number, number] => [
    Math.max(0, Math.floor(Math.min(...points) - 1)),
    Math.min(span, Math.ceil(Math.max(...points) + 1)),
  ];
  for (const part of parts) {
    if (part.form === 'bead') {
      const {
        ink,
        middle,
        dots: [broad, high],
      } = part;
      const [x, y] = middle;
      const middleX = wide / 2 + (x * cos - y * sin) * across;
      const middleY = tall / 2 + (x * sin + y * cos) * down;
      const sizeX = beadSpan(broad, middleX, wide);
      const sizeY = beadSpan(high, middleY, tall);
      const left = beginning(middleX, sizeX, wide);
      const top = Math.floor(middleY - sizeY / 2 + 0.5);
      for (let row = Math.max(0, top); row < top + sizeY; row += 1) {
        for (
          let column = Math.max(0, left);
          column < left + sizeX;
          column += 1
        ) {
          if (row < tall && column < wide) dots[row * wide + column] = ink;
        }
      }
      continue;
    }
    const { ink, within: isWithin = false } = part;
    const corners = cornersOf(part, thinnest);
    const [left, right] =
      corners === null
        ? [0, wide]
        : within(
            corners.map(([x, y]) => wide / 2 + (x * cos - y * sin) * across),
            wide,
          );
    const [top, foot] =
      corners === null
        ? [0, tall]
        : within(
            corners.map(([x, y]) => tall / 2 + (x * sin + y * cos) * down),
            tall,
          );
    for (let row = top; row < foot; row += 1) {
      const y = (row + 0.5 - tall / 2) / down;
      for (let column = left; column < right; column += 1) {
        const at = row * wide + column;
        if (isWithin && dots[at] === 0) continue;
        const x = (column + 0.5 - wide / 2) / across;
        if (covers(part, x * cos + y * sin, y * cos - x * sin, thinnest)) {
          dots[at] = ink;
        }
      }
    }
  }
  return canvas;
}

/** How a machine's artist lights things. */
export const SHADINGS = ['flat', 'lit', 'round', 'half', 'screen'] as const;
export type Shading = (typeof SHADINGS)[number];

/** `picture` lit from its upper left, as `shading` has it. */
export function shaded(picture: Canvas, shading: Shading): Canvas {
  if (shading === 'flat') return picture;
  const { wide, tall, dots } = picture;
  const canvas = canvasOf(wide, tall);
  const deep = Math.max(1, Math.round(Math.min(wide, tall) / 14));
  const isIn = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < wide && y < tall && dots[y * wide + x] !== 0;
  const { main, shade, light, second, deep: secondShade } = SLOT;
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const at = y * wide + x;
      const ink = dots[at] ?? 0;
      canvas.dots[at] = ink;
      if (ink !== main && ink !== second) continue;
      const isShady =
        shading === 'half'
          ? x >= wide / 2 + deep
          : shading === 'screen'
            ? y > tall * 0.55 && (x + y) % 2 === 0
            : shading === 'round' && (!isIn(x + deep, y) || !isIn(x, y + deep));
      const isLit =
        shading !== 'half' && !isIn(x - deep, y) && !isIn(x, y - deep);
      const dim = ink === main ? shade : secondShade;
      canvas.dots[at] = isShady ? dim : isLit && ink === main ? light : ink;
    }
  }
  return canvas;
}

/** What `picture` is bounded by, and nothing of what is in it. */
export function hollowed(picture: Canvas): Canvas {
  const { wide, tall, dots } = picture;
  const canvas = canvasOf(wide, tall);
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const at = y * wide + x;
      const isEdge =
        dots[at] !== 0 &&
        (inkAt(picture, x - 1, y) === 0 ||
          inkAt(picture, x + 1, y) === 0 ||
          inkAt(picture, x, y - 1) === 0 ||
          inkAt(picture, x, y + 1) === 0);
      if (isEdge) canvas.dots[at] = SLOT.main;
    }
  }
  return canvas;
}

/** `picture` with a line of `ink` about it, wherever there is a dot to spare. */
export function outlined(picture: Canvas, ink: number): Canvas {
  const { wide, tall, dots } = picture;
  const canvas = canvasOf(wide, tall);
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const at = y * wide + x;
      const own = dots[at] ?? 0;
      const isBeside =
        own === 0 &&
        ((x > 0 && dots[at - 1] !== 0) ||
          (x < wide - 1 && dots[at + 1] !== 0) ||
          (y > 0 && dots[at - wide] !== 0) ||
          (y < tall - 1 && dots[at + wide] !== 0));
      canvas.dots[at] = isBeside ? ink : own;
    }
  }
  return canvas;
}
