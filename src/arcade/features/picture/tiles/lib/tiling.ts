import { type Canvas, canvasOf, type Span } from '../../canvas';
import { type Animated, type TextureName, TEXTURES } from '../config/textures';

/** Which of the eight cells about a cell are filled as it is, a bit each. */
const NEIGHBOURS = {
  north: 1,
  east: 2,
  south: 4,
  west: 8,
  northEast: 16,
  southEast: 32,
  southWest: 64,
  northWest: 128,
} as const;
/** The way to each of `NEIGHBOURS`, in the order of its bits. */
export const WAYS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
] as const;

/** How many cells that look alike but for their seed there are. */
export const VARIANTS = 8;

type Asked = Animated & {
  texture: TextureName;
  /** `NEIGHBOURS`'s bits. */
  joined: number;
  /** Below `VARIANTS`. */
  variant: number;
};

/** The pictures of a machine's filled cells, `span` large, each made once. */
export type Tiling = (asked: Asked, span: Span) => Canvas;

/** Of a filled cell's corner: how far in a dot is, below zero where the corner is cut away. */
function cornered(
  x: number,
  y: number,
  round: number,
  opens: readonly [boolean, boolean, boolean],
): number {
  const [isOpenAcross, isOpenAlong, isOpenAslant] = opens;
  if (isOpenAcross && isOpenAlong) {
    if (x >= round || y >= round) return Math.min(x, y);
    const [dx, dy] = [round - x - 0.5, round - y - 0.5];
    return round - Math.hypot(dx, dy);
  }
  if (isOpenAcross) return x;
  if (isOpenAlong) return y;
  return isOpenAslant ? Math.hypot(x, y) : Number.POSITIVE_INFINITY;
}

/** Tiles whose outer corners are cut to a round of `round` dots. */
export function tilingOf(round: number): Tiling {
  const pictures = new Map<string, Canvas>();
  return ({ texture, joined, variant, pictured }, { wide, tall }) => {
    const key = `${texture}/${String((joined * VARIANTS + variant) * 4 + pictured)}/${String(wide)}/${String(tall)}`;
    const known = pictures.get(key);
    if (known !== undefined) return known;
    const canvas = canvasOf(wide, tall);
    const isOpen = (bit: number): boolean => (joined & bit) === 0;
    const { north, east, south, west } = NEIGHBOURS;
    const { northEast, southEast, southWest, northWest } = NEIGHBOURS;
    for (let y = 0; y < tall; y += 1) {
      for (let x = 0; x < wide; x += 1) {
        const [right, below] = [wide - 1 - x, tall - 1 - y];
        const nw = cornered(x, y, round, [
          isOpen(west),
          isOpen(north),
          isOpen(northWest),
        ]);
        const ne = cornered(right, y, round, [
          isOpen(east),
          isOpen(north),
          isOpen(northEast),
        ]);
        const sw = cornered(x, below, round, [
          isOpen(west),
          isOpen(south),
          isOpen(southWest),
        ]);
        const se = cornered(right, below, round, [
          isOpen(east),
          isOpen(south),
          isOpen(southEast),
        ]);
        const deep = Math.min(nw, ne, sw, se);
        if (deep < 0) continue;
        const across = Math.min(isOpen(west) ? x : 99, isOpen(north) ? y : 99);
        const back = Math.min(
          isOpen(east) ? right : 99,
          isOpen(south) ? below : 99,
        );
        canvas.dots[y * wide + x] = TEXTURES[texture]({
          x,
          y,
          wide,
          tall,
          within: Math.floor(deep),
          isLit: across <= back,
          seed: variant,
          pictured,
        });
      }
    }
    pictures.set(key, canvas);
    return canvas;
  };
}
