import { type Box, clamp, frame, type Span, type Spot } from '../../canvas';
import { INK } from '../../colour';
import { boardIn, type Kit } from '../../kit';
import type { Gaze } from '../model/sight';
import { type Painter, playerSpot, type Shown } from './actors';
import { darken, type Flat, layBodies, layTiles } from './flat';
import { groundOf } from './ground';
import { layRadar } from './radar';
import { shakeOf } from './sparks';

/** Where along a field `room` dots long a board of `many` cells begins, for its place `at` to be in the middle. */
const along = (
  at: number,
  side: number,
  room: number,
  many: number,
  isRound: boolean,
): number => {
  const wanted = room / 2 - at * side;
  const least = room - many * side;
  if (isRound) return wanted;
  return least > 0 ? least / 2 : clamp(wanted, least, 0);
};

/** Where a board larger than the field is, so that the player is in the middle of it as far as its edges let. */
function following(
  { design }: Kit,
  field: Box,
  cell: Span,
  { x, y }: Spot,
): Spot {
  const { board, laws } = design;
  const both = laws.edges === 'wrap' || laws.edges === 'twist';
  const isRoundAcross = both || laws.edges === 'tube';
  return {
    x: Math.round(
      field.x + along(x, cell.wide, field.wide, board.wide, isRoundAcross),
    ),
    y: Math.round(field.y + along(y, cell.tall, field.tall, board.tall, both)),
  };
}

/** Where a flat board is on the canvas as a scene now is. */
type FlatOf = (shown: Shown) => Flat;

/** The whole board in the middle of its field. */
function wholeOf({ layout, design }: Kit): FlatOf {
  const { cell } = layout;
  const field = boardIn(layout, design.board);
  return ({ scene }) => {
    const shake = shakeOf(scene.marks);
    const origin = {
      x: field.x + Math.round(shake.x * cell.wide),
      y: field.y + Math.round(shake.y * cell.tall),
    };
    return { origin, cell, field };
  };
}

/** Part of the board from near by, the player in the middle. */
function partOf(kit: Kit): FlatOf {
  const { field, cell: whole } = kit.layout;
  const larger = kit.rolls.among('larger', [1.5, 1.75, 2]);
  const cell = {
    wide: Math.round(whole.wide * larger),
    tall: Math.round(whole.tall * larger),
  };
  return ({ scene, actors }) => ({
    origin: following(kit, field, cell, playerSpot(scene, actors)),
    cell,
    field,
  });
}

/** A flat board as a gaze sees it. */
export function flatGazeOf(kit: Kit): Gaze {
  const isNear = kit.view === 'near';
  const flatOf = isNear ? partOf(kit) : wholeOf(kit);
  return {
    field: isNear ? kit.layout.field : boardIn(kit.layout, kit.design.board),
    sightOf: (shown) => {
      const { origin, cell } = flatOf(shown);
      return (x, y) => ({
        x: origin.x + x * cell.wide,
        y: origin.y + y * cell.tall,
        size: cell.tall,
        far: 0,
      });
    },
    walls: 0,
    holds: 'flat',
    swell: 1,
    isOnce: false,
    isBent: false,
    leaves: null,
    horizonOf: null,
  };
}

/** The whole board from above, or from the side. */
export function aboveOf(kit: Kit): Painter {
  const { layout, design } = kit;
  const { field, cell } = layout;
  const own = boardIn(layout, design.board);
  const flatOf = wholeOf(kit);
  const ground = groundOf(kit, cell);
  const isOpen = design.laws.edges !== 'wall' || design.board.wall === 0;
  const spare = {
    x: own.x - 1,
    y: own.y - 1,
    wide: own.wide + 2,
    tall: own.tall + 2,
  };
  return (canvas, shown) => {
    const flat = flatOf(shown);
    ground(canvas, own, shown.scene.seconds, { x: 0, y: 0 });
    if (isOpen && (own.wide < field.wide || own.tall < field.tall)) {
      frame(canvas, spare, INK.dim);
    }
    layTiles(canvas, kit, shown.scene, flat);
    layBodies(canvas, kit, shown, flat);
    darken(canvas, kit, shown, flat);
  };
}

/** Part of the board from near by, and all of it, small, in a corner. */
export function nearOf(kit: Kit): Painter {
  const { layout, design } = kit;
  const { field, cell: whole } = layout;
  const flatOf = partOf(kit);
  let ground: ReturnType<typeof groundOf> | null = null;
  const side = whole.wide > 6 ? 2 : 1;
  const map = {
    x: field.x + field.wide - design.board.wide * side - 5,
    y: field.y + 4,
  };
  return (canvas, shown) => {
    const flat = flatOf(shown);
    const { origin, cell } = flat;
    ground ??= groundOf(kit, cell);
    // Half as fast as the board, and never below zero for what counts cells of it.
    const by = {
      x: (field.x - origin.x) / 2 + 9999 * cell.wide,
      y: (field.y - origin.y) / 2 + 9999 * cell.tall,
    };
    ground(canvas, field, shown.scene.seconds, by);
    layTiles(canvas, kit, shown.scene, flat);
    layBodies(canvas, kit, shown, flat);
    darken(canvas, kit, shown, flat);
    layRadar(canvas, kit, shown, map, side);
  };
}
