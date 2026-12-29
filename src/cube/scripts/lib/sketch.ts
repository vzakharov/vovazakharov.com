import {
  dot,
  forward,
  minus,
  type Pose,
  type Quad,
  type Vec3,
} from '@/cube/entities/world';

/** How far before the eye a face is cut off, and how much of a room side half a picture's width is, a room side off. */
const NEAR = 0.01;
const HALF = 0.85;

/** Where the light of a sketch comes from. */
const LIT_FROM: Vec3 = [0.36, 0.86, 0.36];

/** A sketch's size, in pixels. */
type Size = { wide: number; tall: number };

/** The way from a point of the room to the frame of the eye `pose`: to its right, up, and ahead of it. */
function seenBy({ u, v, eyeAbove, yaw, elevation }: Pose) {
  const level = forward(yaw);
  const right = forward(yaw + Math.PI / 2);
  const [cos, sin] = [Math.cos(elevation), Math.sin(elevation)];
  const ahead: Vec3 = [level[0] * cos, sin, level[2] * cos];
  const over: Vec3 = [-level[0] * sin, cos, -level[2] * sin];
  return (at: Vec3): Vec3 => {
    const off = minus(at, [u, eyeAbove, v]);
    return [dot(off, right), dot(off, over), dot(off, ahead)];
  };
}

/** What of the face `points`, in the eye's frame, is before the eye. */
const cut = (points: readonly Vec3[]): Vec3[] =>
  points.flatMap((point, nth): Vec3[] => {
    const next = points[(nth + 1) % points.length] ?? point;
    const kept = point[2] >= NEAR ? [point] : [];
    if (point[2] >= NEAR === next[2] >= NEAR) return kept;
    const share = (NEAR - point[2]) / (next[2] - point[2]);
    return [
      ...kept,
      [
        point[0] + share * (next[0] - point[0]),
        point[1] + share * (next[1] - point[1]),
        NEAR,
      ],
    ];
  });

const byte = (paint: number, shift: number, light: number): number =>
  Math.min(255, Math.round(((paint >> shift) & 0xff) * light));

/** The faces of `quads`, the farthest first: flat polygons of those that look the eye's way, as the page has them, or outlines alone of what `isStill`. */
function faces(
  quads: readonly Quad[],
  pose: Pose,
  { wide, tall }: Size,
  isStill: boolean,
): string {
  const seen = seenBy(pose);
  const scale = wide / 2 / HALF;
  return quads
    .filter(
      ({ corners: [corner], normal }) =>
        isStill ||
        dot(minus(corner, [pose.u, pose.eyeAbove, pose.v]), normal) < 0,
    )
    .map(({ corners, normal, paint = 0xb0_b0_a8 }) => {
      const points = corners.map((corner) => seen(corner));
      const depth = points.reduce((sum, point) => sum + point[2], 0);
      const light = 0.62 + 0.38 * Math.abs(dot(normal, LIT_FROM));
      return { points: cut(points), depth, light, paint };
    })
    .filter(({ points }) => points.length > 2)
    .toSorted((a, b) => b.depth - a.depth)
    .map(({ points, light, paint }) => {
      const at = points
        .map(([x, y, ahead]) => {
          const across = wide / 2 + (x / ahead) * scale;
          const down = tall / 2 - (y / ahead) * scale;
          return `${across.toFixed(1)},${down.toFixed(1)}`;
        })
        .join(' ');
      const tint = [16, 8, 0].map((shift) => byte(paint, shift, light));
      const look = isStill
        ? 'fill="none" stroke="#8a8a84"'
        : `fill="rgb(${tint.join(',')})" stroke="#0004"`;
      return `<polygon points="${at}" ${look} stroke-width="0.4"/>`;
    })
    .join('');
}

/**
 * An SVG of one instant, seen by `pose`: `moving` in flat paint, over the
 * outlines of what stands about, `still`, whether that would hide it or not.
 */
export const sketched = (
  pose: Pose,
  { still, moving }: Record<'still' | 'moving', readonly Quad[]>,
  size: Size,
): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${String(size.wide)}" height="${String(size.tall)}" style="background:#e9e7df;display:block">${faces(still, pose, size, true)}${faces(moving, pose, size, false)}</svg>`;
