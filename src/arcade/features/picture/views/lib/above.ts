import { type Box, clamp, frame, type Span, type Spot } from '../../canvas';
import { INK } from '../../colour';
import { boardIn, type Kit } from '../../kit';
import { type Painter, playerSpot } from './actors';
import { darken, type Flat, layBodies, layTiles } from './flat';
import { groundOf } from './ground';
import { layRadar } from './radar';
import { shakeOf } from './sparks';

/** Where a board larger than the field is, so that the player is in the middle of it as far as its edges let. */
export function following(
  { design }: Kit,
  field: Box,
  cell: Span,
  { x, y }: Spot,
): Spot {
  const { board, laws } = design;
  const both = laws.edges === 'wrap' || laws.edges === 'twist';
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
  const isRoundAcross = both || laws.edges === 'tube';
  return {
    x: Math.round(
      field.x + along(x, cell.wide, field.wide, board.wide, isRoundAcross),
    ),
    y: Math.round(field.y + along(y, cell.tall, field.tall, board.tall, both)),
  };
}

/** The whole board from above, or from the side. */
export function aboveOf(kit: Kit): Painter {
  const { layout, design } = kit;
  const { field, cell } = layout;
  const own = boardIn(layout, design.board);
  const ground = groundOf(kit, cell);
  const isOpen = design.laws.edges !== 'wall' || design.board.wall === 0;
  const spare = {
    x: own.x - 1,
    y: own.y - 1,
    wide: own.wide + 2,
    tall: own.tall + 2,
  };
  return (canvas, shown) => {
    const { seconds, marks } = shown.scene;
    const shake = shakeOf(marks);
    const flat: Flat = {
      origin: {
        x: own.x + Math.round(shake.x * cell.wide),
        y: own.y + Math.round(shake.y * cell.tall),
      },
      cell,
      field: own,
    };
    ground(canvas, own, seconds, { x: 0, y: 0 });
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
  const { layout, design, rolls } = kit;
  const { field, cell: whole } = layout;
  const larger = rolls.among('larger', [1.5, 1.75, 2]);
  const cell = {
    wide: Math.round(whole.wide * larger),
    tall: Math.round(whole.tall * larger),
  };
  const ground = groundOf(kit, cell);
  const side = whole.wide > 6 ? 2 : 1;
  const map = {
    x: field.x + field.wide - design.board.wide * side - 5,
    y: field.y + 4,
  };
  return (canvas, shown) => {
    const { scene, actors } = shown;
    const spot = playerSpot(scene, actors);
    const origin = following(kit, field, cell, spot);
    const flat: Flat = { origin, cell, field };
    const by = {
      x: ((field.x - origin.x) * 1) / 2 + 9999 * cell.wide,
      y: ((field.y - origin.y) * 1) / 2 + 9999 * cell.tall,
    };
    ground(canvas, field, scene.seconds, by);
    layTiles(canvas, kit, scene, flat);
    layBodies(canvas, kit, shown, flat);
    darken(canvas, kit, shown, flat);
    layRadar(canvas, kit, shown, map, side);
  };
}
