import { downOf, eastOf, HEADINGS } from '@/arcade/shared/headings';

import { YOU } from '@/arcade/entities/game';

import {
  type Box,
  type Canvas,
  clamp,
  dot,
  fill,
  type Span,
  type Spot,
} from '../../canvas';
import { INK } from '../../colour';
import type { Kit } from '../../kit';
import type { Gaze } from '../model/sight';
import { type Painter, playerSpot, type Shown } from './actors';
import { backdropOf } from './ground';
import { type Camera, castBoard, sightBy } from './lens';
import { layRadar } from './radar';
import { layStanding } from './stand';
import { shakeOf } from './sparks';
import { floorOf, surfaceOf } from './surface';

/** One way of standing an eye over a board. */
type Stand = {
  camera: (shown: Shown) => Camera;
  field: Box;
  hasHorizon: boolean;
  /** How tall what is solid stands, in cells. */
  walls: number;
  farthest: number;
  /** How much larger than it is a figure is drawn. */
  swell: number;
  /** Draws what is between the eye and the board. */
  before: ((canvas: Canvas, shown: Shown) => void) | null;
  leaves: number | null;
};

const NORTH: Spot = { x: 0, y: -1 };

/** The eye of `stand` as it is now, knocked about by what happens. */
function shakenBy({ camera }: Stand, shown: Shown): Camera {
  const eye = camera(shown);
  const { x, y } = shakeOf(shown.scene.marks);
  return {
    ...eye,
    middle: eye.middle + Math.round(x * 10),
    horizon: eye.horizon + Math.round(y * 10),
  };
}

const turnOf = ({ ahead }: Camera): number =>
  Math.atan2(ahead.x, -ahead.y) / (2 * Math.PI);

const gazeBy = (stand: Stand): Gaze => {
  const { field, walls, swell, leaves, farthest, hasHorizon } = stand;
  return {
    field,
    walls,
    swell,
    leaves,
    holds: 'squat',
    isOnce: false,
    // A line that goes behind the eye is seen as far as it is before it.
    isBent: hasHorizon,
    sightOf: (shown) => sightBy(shakenBy(stand, shown), farthest),
    horizonOf: hasHorizon
      ? (shown) => {
          const eye = shakenBy(stand, shown);
          return { y: eye.horizon, turn: turnOf(eye) };
        }
      : null,
  };
};

/** The board as `stand` has it seen. */
function seenBy(kit: Kit, stand: Stand): Painter {
  const { goes } = kit;
  const { field, hasHorizon, walls, farthest, before } = stand;
  const gaze = gazeBy(stand);
  const floor = floorOf(kit.rolls);
  const backdrop = backdropOf(kit, hasHorizon);
  let depths = new Float32Array(0);
  return (canvas, shown) => {
    const eye = shakenBy(stand, shown);
    const horizon = Math.round(eye.horizon);
    const sky = hasHorizon
      ? { ...field, tall: Math.max(1, horizon - field.y) }
      : field;
    if (hasHorizon) {
      const ground = {
        ...field,
        y: horizon,
        tall: field.y + field.tall - horizon,
      };
      fill(canvas, ground, INK.sky + 1);
    }
    backdrop(canvas, sky, shown.scene.seconds, turnOf(eye));
    if (depths.length !== canvas.dots.length) {
      depths = new Float32Array(canvas.dots.length);
    }
    depths.fill(Number.POSITIVE_INFINITY);
    const surface = surfaceOf(kit, shown, floor);
    castBoard(canvas, depths, surface, eye, {
      field,
      goes,
      walls,
      farthest,
      isHazy: hasHorizon,
    });
    const sight = sightBy(eye, farthest);
    layStanding(canvas, kit, shown, gaze, { sight, surface, depths });
    before?.(canvas, shown);
  };
}

/** The whole board going off from whoever looks, who stands at its foot. */
function floorStand(kit: Kit): Stand {
  const { design, layout, rolls } = kit;
  const { field } = layout;
  const { wide, tall } = design.board;
  // How much smaller the far edge is than the near one.
  const share = rolls.among('floor/share', [0.52, 0.6, 0.66]);
  const nearest = field.wide / (wide + 1.2);
  const least = (tall * share) / (1 - share);
  const deep = Math.min(field.tall * 0.86, nearest * tall * 0.95);
  const high = deep / (nearest * (1 - share));
  const foot = field.y + field.tall - Math.max(10, (field.tall - deep) * 0.4);
  const camera = (): Camera => ({
    x: wide / 2,
    y: tall + least,
    ahead: NORTH,
    high,
    lens: nearest * least,
    middle: field.x + field.wide / 2,
    horizon: foot - high * nearest,
  });
  return {
    camera,
    field,
    hasHorizon: false,
    walls: rolls.among('floor/walls', [0.5, 0.7]),
    farthest: least + tall + 2,
    swell: 1.3,
    before: null,
    leaves: null,
  };
}

/** From behind the player and above, and all of the board in a corner. */
function chaseStand(kit: Kit): Stand {
  const { layout, rolls, goes, design } = kit;
  const { field } = layout;
  const { wide, tall } = design.board;
  const behind = rolls.among('chase/behind', [5, 6]);
  const across = rolls.among('chase/across', [18, 21]);
  const high = behind * rolls.among('chase/high', [0.72, 0.9]);
  const camera = ({ scene, actors }: Shown): Camera => {
    const { x, y } = playerSpot(scene, actors);
    return {
      x: goes.across ? x : clamp(x, 6, wide - 6),
      y: (goes.along ? y : Math.min(y, tall - 2.6)) + behind,
      ahead: NORTH,
      high,
      lens: across * behind,
      middle: field.x + field.wide / 2,
      horizon: field.y + field.tall * 0.66 - high * across,
    };
  };
  return {
    camera,
    field,
    hasHorizon: true,
    walls: 0.6,
    farthest: 26,
    swell: 1,
    leaves: null,
    before: (canvas, shown) => {
      const side = 2;
      const at = { x: field.x + field.wide - wide * side - 6, y: field.y + 4 };
      layRadar(canvas, kit, shown, at, side);
    },
  };
}

/** Lays the foot of a cockpit: a board of lamps with a map of the place in the middle. */
function layPanel(
  canvas: Canvas,
  kit: Kit,
  shown: Shown,
  box: Box,
  side: number,
): void {
  const { x, y, wide, tall } = box;
  fill(canvas, box, INK.panel);
  fill(canvas, { x, y, wide, tall: 2 }, INK.dim);
  const { wide: columns, tall: rows } = kit.design.board;
  const map: Span = { wide: columns * side + 2, tall: rows * side + 2 };
  const at = { x: x + (wide - map.wide) / 2, y: y + (tall - map.tall) / 2 + 1 };
  layRadar(canvas, kit, shown, at, side);
  const { rolls } = kit;
  for (const way of [-1, 1]) {
    for (let n = 0; n < 12; n += 1) {
      const isLit =
        (Math.floor(shown.scene.seconds * 3) +
          rolls.whole(`lamp/${String(n)}`, 0, 9)) %
          4 !==
        0;
      const column = x + wide / 2 + way * (map.wide / 2 + 14 + (n % 4) * 12);
      const lamp = {
        x: column - 4,
        y: y + 10 + Math.floor(n / 4) * 12,
        wide: 8,
        tall: 6,
      };
      const ink = [INK.accent, INK.other, INK.dim][(n * 7) % 3] ?? INK.dim;
      fill(canvas, lamp, isLit ? ink : INK.black);
    }
  }
}

/** Out of the player's own eyes. */
function cockpitStand(kit: Kit): Stand {
  const { layout, design } = kit;
  const { field: whole } = layout;
  const side = 2;
  const panel = design.board.tall * side + 10;
  const field = { ...whole, tall: whole.tall - panel };
  const foot = { ...whole, y: whole.y + field.tall, tall: panel };
  const camera = ({ scene, actors }: Shown): Camera => {
    const { x, y } = playerSpot(scene, actors);
    const you = actors.find(({ member }) => member.id === YOU);
    const heading = you?.heading ?? HEADINGS * 0.75;
    return {
      x,
      y,
      ahead: { x: eastOf(heading), y: downOf(heading) },
      high: 0.62,
      lens: field.wide / 2,
      middle: field.x + field.wide / 2,
      horizon: field.y + field.tall * 0.46,
    };
  };
  return {
    camera,
    field,
    hasHorizon: true,
    walls: 1,
    farthest: 24,
    swell: 1,
    leaves: YOU,
    before: (canvas, shown) => {
      const [x, y] = [field.x + field.wide / 2, field.y + field.tall * 0.52];
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ] as const) {
        for (let n = 4; n < 9; n += 1)
          dot(canvas, x + dx * n, Math.round(y) + dy * n, INK.accent);
      }
      layPanel(canvas, kit, shown, foot, side);
    },
  };
}

const STANDS = {
  floor: floorStand,
  chase: chaseStand,
  cockpit: cockpitStand,
} as const;
type Afar = keyof typeof STANDS;

export const afarOf = (kit: Kit, view: Afar): Painter =>
  seenBy(kit, STANDS[view](kit));

/** The same as a gaze, and what is drawn before it. */
export function afarGazeOf(
  kit: Kit,
  view: Afar,
): { gaze: Gaze; before: Stand['before'] } {
  const stand = STANDS[view](kit);
  return { gaze: gazeBy(stand), before: stand.before };
}
