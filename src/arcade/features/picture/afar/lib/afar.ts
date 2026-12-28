import { HEADINGS } from '@/arcade/shared/headings';
import { FOUR_WAYS, turnsItself, YOU } from '@/arcade/entities/game';

import {
  type Box,
  type Canvas,
  clamp,
  cycled,
  dot,
  fill,
  type Span,
  type Spot,
  TURN,
} from '../../canvas';
import { INK } from '../../colour';
import type { Kit } from '../../kit';
import {
  backdropOf,
  type Figured,
  type Gaze,
  layRadar,
  layStanding,
  type Painter,
  playerSpot,
  radarSideOf,
  shakeOf,
  type Shown,
  surfacesOf,
  swollen,
} from '../../staging';
import { type Camera, castBoard, type Lensed, sightBy, turnOf } from './lens';

/** One way of standing an eye over a board. */
type Stand = Figured &
  Lensed & {
    camera: (shown: Shown) => Camera;
    hasHorizon: boolean;
    /** Draws what is between the eye and the board. */
    before: ((canvas: Canvas, shown: Shown) => void) | null;
  };

const NORTH: Spot = { x: 0, y: -1 };

/** The eye of `stand` as it is now, knocked about by what happens. */
function shakenBy({ camera }: Stand, shown: Shown): Camera {
  const eye = camera(shown);
  const { x, y } = shakeOf(shown.scene.marks);
  const { vanishing } = eye;
  return {
    ...eye,
    vanishing: {
      x: vanishing.x + Math.round(x * 10),
      y: vanishing.y + Math.round(y * 10),
    },
  };
}

/** The heading the player has; north where there is nobody. */
const facedBy = ({ actors }: Shown): number =>
  actors.find(({ member }) => member.id === YOU)?.faces ?? HEADINGS * 0.75;

/**
 * Which way the player faces, for an eye that turns with them: as they turn it
 * comes round after them, `quick` telling how soon, and is there at once in a
 * scene that does not go on from the last one.
 */
function lookingWith(quick: number): (shown: Shown) => Spot {
  let [at, last] = [0, Number.NEGATIVE_INFINITY];
  return (shown) => {
    const { seconds } = shown.scene;
    const gone = seconds - last;
    const wanted = facedBy(shown);
    const gap = cycled(wanted - at + HEADINGS / 2, HEADINGS) - HEADINGS / 2;
    const isOn = gone >= 0 && gone < 0.5;
    at = isOn ? at + gap * (1 - Math.exp(-gone * quick)) : wanted;
    last = seconds;
    const angle = (at / HEADINGS) * TURN;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  };
}

const gazeBy = (stand: Stand): Gaze => {
  const { field, wallsTall, swell, leaves, farthest, hasHorizon } = stand;
  return {
    field,
    wallsTall,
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
          const { y } = eye.vanishing;
          return { y, turn: turnOf(eye) };
        }
      : null,
  };
};

/** The board as `stand` has it seen. */
function seenBy(kit: Kit, stand: Stand): Painter {
  const { goes } = kit;
  const { field, hasHorizon, wallsTall, farthest, before } = stand;
  const gaze = gazeBy(stand);
  const surfaceOf = surfacesOf(kit);
  const backdrop = backdropOf(kit, hasHorizon);
  let depths = new Float32Array(0);
  return (canvas, shown) => {
    const eye = shakenBy(stand, shown);
    const horizon = Math.round(eye.vanishing.y);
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
    const surface = surfaceOf(shown);
    castBoard(canvas, depths, surface, eye, {
      field,
      goes,
      wallsTall,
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
  const { cast, design, layout, rolls } = kit;
  const { field } = layout;
  const { wide, tall } = design.board;
  const swell = 1.55;
  // How much smaller the far edge is than the near one.
  const share = rolls.among('floor/share', [0.52, 0.6, 0.66]);
  const nearest = field.wide / (wide + 1.2);
  const least = (tall * share) / (1 - share);
  const reach = Math.max(...cast.map((member) => member.reach));
  // Over the far edge there is room for the largest there is to stand at it.
  const head = (swollen(reach, swell) - 0.5) * nearest * share;
  const deep = Math.min(
    field.tall * 0.86,
    field.tall - 10 - head,
    nearest * tall * 0.95,
  );
  const high = deep / (nearest * (1 - share));
  const foot = field.y + field.tall - Math.max(10, (field.tall - deep) * 0.4);
  const camera = (): Camera => ({
    x: wide / 2,
    y: tall + least,
    ahead: NORTH,
    loft: high,
    lens: nearest * least,
    vanishing: { x: field.x + field.wide / 2, y: foot - high * nearest },
  });
  return {
    camera,
    field,
    hasHorizon: false,
    wallsTall: rolls.among('floor/walls', [0.5, 0.7]),
    farthest: least + tall + 2,
    swell,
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
  // Whoever is turned by the stick is followed from behind, whichever way that is.
  const looking = turnsItself(design.control) ? lookingWith(6) : null;
  const camera = (shown: Shown): Camera => {
    const { x, y } = playerSpot(shown.scene, shown.actors);
    const ahead = looking?.(shown) ?? NORTH;
    const eye =
      looking === null
        ? {
            x: goes.across ? x : clamp(x, 6, wide - 6),
            y: (goes.along ? y : Math.min(y, tall - 2.6)) + behind,
          }
        : { x: x - ahead.x * behind, y: y - ahead.y * behind };
    return {
      ...eye,
      ahead,
      loft: high,
      lens: across * behind,
      vanishing: {
        x: field.x + field.wide / 2,
        y: field.y + field.tall * 0.66 - high * across,
      },
    };
  };
  return {
    camera,
    field,
    hasHorizon: true,
    wallsTall: 0.6,
    farthest: 26,
    swell: 1,
    leaves: null,
    before: (canvas, shown) => {
      const side = radarSideOf(design);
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
  const side = radarSideOf(design);
  const panel = design.board.tall * side + 10;
  const field = { ...whole, tall: whole.tall - panel };
  const foot = { ...whole, y: whole.y + field.tall, tall: panel };
  const looking = lookingWith(18);
  const camera = (shown: Shown): Camera => {
    const { x, y } = playerSpot(shown.scene, shown.actors);
    return {
      x,
      y,
      ahead: looking(shown),
      loft: 0.62,
      lens: field.wide / 2,
      vanishing: {
        x: field.x + field.wide / 2,
        y: field.y + field.tall * 0.46,
      },
    };
  };
  return {
    camera,
    field,
    hasHorizon: true,
    wallsTall: 1,
    farthest: 24,
    swell: 1,
    leaves: YOU,
    before: (canvas, shown) => {
      const [x, y] = [field.x + field.wide / 2, field.y + field.tall * 0.52];
      for (const [dx, dy] of FOUR_WAYS) {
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
  const { before } = stand;
  return { gaze: gazeBy(stand), before };
}
