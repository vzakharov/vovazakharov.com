import type { WithTall } from '@/kernel/shared/typings';

import {
  type Box,
  canvasOf,
  clamp,
  cycled,
  fill,
  lay,
  type Spot,
  TURN,
} from '../../canvas';
import { INK } from '../../colour';
import { CHIPS } from '../../hardware';
import type { Kit } from '../../kit';
import {
  backdropOf,
  type Gaze,
  GRAIN,
  layStanding,
  type Painter,
  playerSpot,
  shakeOf,
  surfacesOf,
} from '../../staging';

/** A well looked down into: how large its mouth and its far end, the pit, are, in dots, and where, and how many rows it is deep. */
type Well = WithTall & {
  mouth: number;
  pit: number;
  /** The middles of the two, the mouth's first. */
  near: Spot;
  far: Spot;
  /** How much wider than tall it is. */
  flatness: number;
  /** How much slower than the mouth the far end goes by. */
  bend: number;
};

const wellIn = ({ x, y, wide, tall }: Box, rows: number): Well => {
  const mouth = tall * 0.5;
  return {
    mouth,
    pit: mouth * 0.13,
    near: { x: x + wide / 2, y: y + tall * 0.5 },
    far: { x: x + wide / 2, y: y + tall * 0.4 },
    flatness: Math.min(1.42, wide / tall),
    // A long well bent as much as a short one would have its far rows lost.
    bend: rows > 14 ? 1.15 : 1.4,
    tall: rows,
  };
};

/** The dots that look at the wall: which of the canvas's each is, and where it looks. */
type Wall = {
  dots: Int32Array;
  /** How far round, as a share of a whole turn. */
  rounds: Float32Array;
  /** How far down the board, in cells. */
  downs: Float32Array;
};

/** The wall as it is seen in `box` of a canvas so many dots `across`. */
function wallOf(box: Box, well: Well, across: number): Wall {
  const { mouth, pit, near, far, flatness, bend, tall } = well;
  const dots: number[] = [];
  const rounds: number[] = [];
  const downs: number[] = [];
  // The ring of each size has its middle on the way from the far end's to the mouth's.
  const lean = (near.y - far.y) / (mouth - pit);
  const base = far.y - lean * pit;
  for (let row = 0; row < box.tall; row += 1) {
    for (let column = 0; column < box.wide; column += 1) {
      const dx = (box.x + column + 0.5 - near.x) / flatness;
      const dy = box.y + row + 0.5 - base;
      const root = Math.sqrt(
        dy * dy * lean * lean + (1 - lean * lean) * (dx * dx + dy * dy),
      );
      const reach = (root - dy * lean) / (1 - lean * lean);
      if (reach < pit || reach > mouth) continue;
      dots.push((box.y + row) * across + box.x + column);
      rounds.push(Math.atan2(dx, dy - lean * reach) / TURN);
      const down = tall * ((reach - pit) / (mouth - pit)) ** (1 / bend);
      downs.push(Math.min(tall - 0.001, down));
    }
  }
  return {
    dots: Int32Array.from(dots),
    rounds: Float32Array.from(rounds),
    downs: Float32Array.from(downs),
  };
}

const gazeBy = ({ design, layout: { field } }: Kit, well: Well): Gaze => ({
  field,
  wallsTall: 1,
  holds: 'upright',
  swell: 1.5,
  isOnce: true,
  isBent: true,
  leaves: null,
  horizonOf: null,
  sightOf: ({ scene, actors }) => {
    const { mouth, pit, near, far, flatness, bend, tall } = well;
    const { wide } = design.board;
    const you = playerSpot(scene, actors);
    return (x, y, over) => {
      const share = clamp(y / tall);
      const wall = pit + (mouth - pit) * share ** bend;
      const slope = ((mouth - pit) * bend * share ** (bend - 1)) / tall;
      const reach = wall * (1 - over * 0.12);
      const angle = ((x - you.x) / wide) * TURN;
      const middle = far.y + ((near.y - far.y) * (wall - pit)) / (mouth - pit);
      return {
        x: near.x + Math.sin(angle) * reach * flatness,
        y: middle + Math.cos(angle) * reach,
        across: Math.max(4, Math.sqrt(((TURN * wall) / wide) * slope)),
        distance: tall - y,
        turn: -angle,
      };
    };
  },
});

export const tunnelGazeOf = (kit: Kit): Gaze =>
  gazeBy(kit, wellIn(kit.layout.field, kit.design.board.tall));

/** Round the inside of a well, whose far pit is the top of the board; it turns so that the player is always at its foot. */
export function tunnelOf(kit: Kit): Painter {
  const { chip, design, layout } = kit;
  const { field } = layout;
  const { wide, tall } = design.board;
  const well = wellIn(field, tall);
  const gaze = gazeBy(kit, well);
  const { dots, rounds, downs } = wallOf(field, well, CHIPS[chip].wide);
  const many = dots.length;
  // Which of the surface's inks the first of each dot's row of the board is.
  const starts = Int32Array.from(downs, (down) => {
    const row = Math.floor(down * GRAIN);
    return (Math.floor(row / GRAIN) * wide * GRAIN + (row % GRAIN)) * GRAIN;
  });
  const surfaceOf = surfacesOf(kit);
  const backdrop = backdropOf(kit, false);
  const isDark = design.laws.litWithin > 0;
  return (canvas, shown) => {
    const { scene, actors } = shown;
    const surface = surfaceOf(shown);
    const shake = shakeOf(scene.marks);
    const you = playerSpot(scene, actors);
    const own = canvasOf(canvas.wide, canvas.tall);
    fill(own, field, INK.black);
    backdrop(own, field, scene.seconds, 0);
    for (let n = 0; n < many; n += 1) {
      const x = cycled((rounds[n] ?? 0) * wide + you.x, wide);
      const round = Math.floor(x * GRAIN);
      const at =
        (starts[n] ?? 0) +
        Math.floor(round / GRAIN) * GRAIN * GRAIN +
        (round % GRAIN);
      const ink =
        isDark && surface.isDark(x, downs[n] ?? 0)
          ? INK.black
          : (surface.inks[at] ?? 0);
      if (ink !== 0) own.dots[dots[n] ?? 0] = ink;
    }
    const sight = gaze.sightOf(shown);
    layStanding(own, kit, shown, gaze, { sight, surface, depths: null });
    lay(canvas, own, { x: shake.x * 8, y: shake.y * 8 });
  };
}
