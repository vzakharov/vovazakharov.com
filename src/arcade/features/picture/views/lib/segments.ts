import {
  type Canvas,
  canvasOf,
  fill,
  frame,
  lay,
  type Span,
  type Spot,
} from '../../canvas';
import { INK, SLOT } from '../../colour';
import { boardIn, type Kit } from '../../kit';
import { type Scenery, sceneryOf } from '../../scenery';
import { type Painter, tailOf } from './actors';
import { darken, eachPlace, pictureOfActor, tileAt } from './flat';
import { writtenOver } from './cues';
import { sparksOf } from './sparks';

/** What each slot of a wall is printed in: a level of the sky's inks, which are the print's. */
const PRINTS: Partial<Record<number, number>> = {
  [SLOT.main]: 19,
  [SLOT.shade]: 13,
  [SLOT.light]: 23,
  [SLOT.second]: 15,
  [SLOT.deep]: 9,
  [SLOT.dark]: 5,
  [SLOT.white]: 23,
};

/** `picture` as it is printed behind the segments. */
function printed({ wide, tall, dots }: Canvas): Canvas {
  const canvas = canvasOf(wide, tall);
  for (const [at, slot] of dots.entries()) {
    const level = PRINTS[slot];
    if (level !== undefined) canvas.dots[at] = INK.sky + level;
  }
  return canvas;
}

/** `picture` as it is made out while it is not lit. */
function unlit({ wide, tall, dots }: Canvas): Canvas {
  const canvas = canvasOf(wide, tall);
  for (const [at, slot] of dots.entries()) {
    const isLit = slot !== 0 && slot !== SLOT.dark && slot !== SLOT.white;
    if (isLit) canvas.dots[at] = INK.panel;
  }
  return canvas;
}

/** The middle of the segment a place is nearest to: there are two to a cell each way, or one for what is large. */
const settled = ({ x, y }: Spot, reach: number): Spot => {
  const many = reach > 1.3 ? 1 : 2;
  return {
    x: (Math.floor(x * many) + 0.5) / many,
    y: (Math.floor(y * many) + 0.5) / many,
  };
};

/** Clears what a body in again at the far side left past the board's edge. */
function wipe(canvas: Canvas, { layout, design }: Kit): void {
  const { field } = layout;
  const { x, y, wide, tall } = boardIn(layout, design.board);
  const [right, foot] = [x + wide + 2, y + tall + 2];
  for (const box of [
    { ...field, wide: x - 2 - field.x },
    { ...field, x: right, wide: field.x + field.wide - right },
    { ...field, tall: y - 2 - field.y },
    { ...field, y: foot, tall: field.y + field.tall - foot },
  ]) {
    if (box.wide > 0 && box.tall > 0) fill(canvas, box, INK.back);
  }
}

/** A game of segments: each thing is at one place or at the next and never between, over a printed place whose every other segment can be made out unlit. */
export function segmentsOf(kit: Kit): Painter {
  const { cast, design, goes, layout, palette, rolls, sheet } = kit;
  const { cell, field } = layout;
  const board = boardIn(layout, design.board);
  const isSide = design.laws.pull === 'down';
  const scenery = rolls.weighed<Scenery | 'none'>('print', [
    ['none', 3],
    ['hills', isSide ? 4 : 0],
    ['town', isSide ? 4 : 0],
    ['quilt', isSide ? 0 : 2],
  ]);
  const print =
    scenery === 'none'
      ? null
      : sceneryOf(scenery, rolls.under('print/of'), field, 0.4);
  const isOpen = design.laws.edges !== 'wall' || design.board.wall === 0;
  const rim = {
    x: board.x - 2,
    y: board.y - 2,
    wide: board.wide + 4,
    tall: board.tall + 4,
  };
  const prints = new Map<Canvas, Canvas>();
  const printOf = (picture: Canvas): Canvas => {
    const known = prints.get(picture) ?? printed(picture);
    prints.set(picture, known);
    return known;
  };
  const placeOf = ({ x, y }: Spot): Spot => ({
    x: board.x + x * cell.wide,
    y: board.y + y * cell.tall,
  });

  /** Those that move and are large enough to be told from a crumb, whose segments are everywhere. */
  const movers = cast.filter(
    ({ kind, reach }) => kind.form === 'body' && reach >= 0.7 && reach < 1.6,
  );
  const span: Span = {
    wide: Math.round(cell.wide * 0.96),
    tall: Math.round(cell.tall * 0.96),
  };
  /** Every segment there is, unlit. */
  const ghostsOf = (tiles: Uint8Array): Canvas => {
    const canvas = canvasOf(board.x + board.wide, board.y + board.tall);
    for (const [at, kind] of tiles.entries()) {
      const x = at % design.board.wide;
      const y = Math.floor(at / design.board.wide);
      const mover = movers[(x + y * 2) % Math.max(1, movers.length)];
      const isWall = cast[kind]?.kind.role === 'ground';
      if (mover === undefined || isWall || (x + y) % 2 === 1) continue;
      const pose = { step: x, heading: (y % 4) * 8 };
      const picture = sheet.drawn(mover.thing, pose, span);
      lay(canvas, unlit(picture), placeOf({ x, y }));
    }
    return canvas;
  };
  let ghosts: Canvas | null = null;

  return (canvas, shown) => {
    const { scene, actors } = shown;
    const { world, game, marks } = scene;
    if (print !== null) lay(canvas, print, field);
    ghosts ??= ghostsOf(world.tiles.subarray(0, game.cells));
    lay(canvas, ghosts, { x: 0, y: 0 });
    if (isOpen) frame(canvas, rim, INK.sky + 8);
    for (const [at, kind] of world.tiles.subarray(0, game.cells).entries()) {
      const [x, y] = [at % game.wide, Math.floor(at / game.wide)];
      const tile = tileAt(kit, scene, x, y, cell);
      if (tile === null) continue;
      const corner = placeOf({ x, y });
      const spot = { x: corner.x + tile.at.x, y: corner.y + tile.at.y };
      const isPrinted = cast[kind]?.kind.role === 'ground';
      if (isPrinted) lay(canvas, printOf(tile.picture), spot);
      else lay(canvas, tile.picture, spot, { row: tile.row });
    }
    const bead = { wide: cell.wide * 0.6, tall: cell.tall * 0.6 };
    const inTail = palette.rowOf(0) * 8 + SLOT.main;
    for (const spot of design.laws.tail > 0 ? tailOf(scene) : []) {
      const { x, y } = placeOf(spot);
      const box = { x: x - bead.wide / 2, y: y - bead.tall / 2, ...bead };
      fill(canvas, box, inTail);
    }
    for (const actor of actors) {
      const { row, flip, member, isHidden } = actor;
      if (isHidden) continue;
      const picture = pictureOfActor(kit, actor, cell);
      eachPlace(kit, scene, settled(actor, member.reach), (spot) => {
        const { x, y } = placeOf(spot);
        const at = { x: x - picture.wide / 2, y: y - picture.tall / 2 };
        lay(canvas, picture, at, { row, flip });
      });
    }
    for (const spark of sparksOf(kit, marks)) {
      const at = placeOf(settled(spark, 0));
      fill(canvas, { ...at, wide: 2, tall: 2 }, INK.text);
    }
    darken(canvas, kit, shown, { origin: board, cell, field: board });
    if (goes.across || goes.along) wipe(canvas, kit);
    for (const { x, y, text } of writtenOver(kit, shown)) {
      const set = { ink: INK.text, align: 'middle' } as const;
      kit.font.write(canvas, text, placeOf({ x, y }), set);
    }
  };
}
