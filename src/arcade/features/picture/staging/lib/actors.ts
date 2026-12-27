import { pick } from '@/kernel/shared/lib/collections';

import { downOf, eastOf } from '@/arcade/shared/headings';
import {
  bodiesSeen,
  type Standing,
  standingOf,
  tailSeen,
  YOU,
} from '@/arcade/entities/game';

import type { Canvas, Laid, Spot, WithInkRow } from '../../canvas';
import type { Member, WithMember } from '../../cast';
import { ROW } from '../../colour';
import type { Pose } from '../../growth';
import type { Kit } from '../../kit';
import type { Scene } from '../../scene';

/** A game as its glass shows it. */
export type Playing = Extract<Scene, { show: 'game' }>;

export type WithPlaying = { scene: Playing };

/** One of a cast somewhere on the board, in cells, and how it is drawn there. */
export type Acting = Spot & Pose & Laid & WithMember;

/** A body as it is drawn: where it is between two ticks, and what state it is in. */
export type Actor = Acting & {
  /** How far it went since the last tick, in cells. */
  went: Spot;
  /** Its place in the order they are to be met in; null where there is none. */
  nth: number | null;
  /** Whether this is a moment it blinks out. */
  isHidden: boolean;
};

/** One of the small round things a line on the board is made of, in the inks of its row. */
type Bead = Spot & WithInkRow;

/** `member` as it is while it harms nobody. */
const tamed = (member: Member): Member => ({
  ...member,
  thing: { ...member.thing, bearing: 'want' },
});

/** How far from the middle of a road its sides are, in cells. */
const ASIDE = 1.5;

/** What stands `across` cells to the right of `actor`, as it faces. */
const besideOf = ({ x, y, faces }: Actor, across: number): Spot => ({
  x: x - downOf(faces) * across,
  y: y + eastOf(faces) * across,
});

/** Whether `member` is a gate: what stands across a road for all to go through. */
const isGate = ({ nature }: Member): boolean => nature.stock.place === 'along';

/** What is seen of a gate: one of its kind to each side of the road. */
const postsOf = (gate: Actor): Actor[] =>
  [-ASIDE, ASIDE].map((across) => ({
    ...gate,
    ...besideOf(gate, across),
    member: { ...gate.member, reach: 1 },
    nth: null,
  }));

/** The line across the road from post to post. */
const lineOf = (gate: Actor): Bead[] =>
  [-1, -0.5, 0, 0.5, 1].map((across) => ({
    ...pick(gate, 'inkRow'),
    ...besideOf(gate, across),
  }));

/** Every body to be drawn, the player last so as to be over the others. */
function actorsOf(
  { cast, palette, sheet, design }: Kit,
  { game, world, since, seconds }: Playing,
  standing: Standing,
): Actor[] {
  const { aim } = design;
  const { ticks, scared, safe, next } = standing;
  const actors: Actor[] = [];
  for (const body of bodiesSeen(world)) {
    const { slot, kind, x, y, movedX, movedY, hue, pointing, stunned } = body;
    const member = cast[kind];
    if (member === undefined) continue;
    const isYou = kind === YOU;
    const isHidden = isYou && safe && Math.floor(seconds * 10) % 3 === 0;
    const { role } = member.nature;
    const isOrdered = aim.want === 'order' && aim.of === kind;
    const isMoving = movedX !== 0 || movedY !== 0;
    const flees = scared && role === 'foe';
    const isCalled =
      isOrdered && hue === next && Math.floor(seconds * 5) % 2 === 1;
    const row =
      stunned && Math.floor(seconds * 8) % 2 === 0
        ? ROW.scared
        : flees
          ? ROW.scared
          : isCalled
            ? ROW.flash
            : palette.rowOf(kind, isOrdered ? 0 : hue);
    // A jump in at the far side is not a way that was gone.
    const isJump =
      Math.abs(movedX) > game.wide / 2 || Math.abs(movedY) > game.tall / 2;
    const behind = isJump ? 0 : 1 - since;
    const pace = isMoving ? 5 : 14;
    const shakes = stunned ? (ticks % 2) * 0.08 : 0;
    actors.push({
      member: flees ? tamed(member) : member,
      x: x - movedX * behind + shakes,
      y: y - movedY * behind,
      inkRow: row,
      strides: Math.floor(ticks / pace) + slot,
      faces: pointing,
      flip: sheet.facing(member.thing) === 'side' && eastOf(pointing) < -0.05,
      went: { x: isJump ? 0 : movedX, y: isJump ? 0 : movedY },
      nth: isOrdered ? hue + 1 : null,
      isHidden,
    });
  }
  return actors.toReversed();
}

/** The cells of the player's tail, the last first, as places in cells. */
const tailOf = ({ palette }: Kit, { game, world }: Playing): Bead[] =>
  tailSeen(game, world)
    .map(([x, y]): Bead => ({ x, y, inkRow: palette.rowOf(YOU) }))
    .toReversed();

/** Where the player is, or last was; the middle of the board where the game has none. */
export function playerSpot(
  { game, world }: Playing,
  actors: readonly Actor[],
): Spot {
  const you = actors.find(({ member }) => member.id === YOU);
  if (you !== undefined) return you;
  // The player's body is the world's first, in or not, and its place the first two of its numbers.
  const [x = 0, y = 0] = world.reals;
  return x === 0 && y === 0 ? { x: game.wide / 2, y: game.tall / 2 } : { x, y };
}

/** A scene with what is worked out of it once for all who draw it. */
export type Shown = WithPlaying & {
  tally: Standing;
  actors: Actor[];
  /** The player's tail, and the line across the road at the gate that is next. */
  beads: Bead[];
};

export function shownOf(kit: Kit, scene: Playing): Shown {
  const tally = standingOf(scene.game, scene.world);
  const actors = actorsOf(kit, scene, tally);
  const next = actors.find(
    ({ member, nth }) => isGate(member) && nth === tally.next + 1,
  );
  return {
    scene,
    tally,
    actors: actors.flatMap((actor) =>
      isGate(actor.member) ? postsOf(actor) : [actor],
    ),
    beads: [...tailOf(kit, scene), ...(next === undefined ? [] : lineOf(next))],
  };
}

/** Paints a game on the part of the canvas that is its own. */
export type Painter = (canvas: Canvas, shown: Shown) => void;
