import { HEADINGS } from '@/arcade/shared/headings';
import { YOU } from '@/arcade/entities/game';

import { speckle, type Spot } from '../../canvas';
import { INK, inkOf, SLOT } from '../../colour';
import type { Beam } from '../../hardware';
import type { Kit, Member } from '../../kit';
import type { Gaze, Sight } from '../model/sight';
import {
  type Actor,
  type Painter,
  playerSpot,
  type Shown,
  tailOf,
} from './actors';
import { contoursOf, type Side } from './contours';
import { eachPlace } from './flat';
import { gleamOf, writtenOver } from './cues';
import { sparksOf } from './sparks';
import { darkOf } from './surface';

/** How many cells of a board that goes on for ever are drawn each way. */
const AROUND = 14;

/** What is drawn of a board that nothing lies on: nothing, lines the way things come, or a net. */
const NETS = ['none', 'lanes', 'net'] as const;

const TURN = 2 * Math.PI;

/** One thing drawn in lines. */
type Drawn = Spot & {
  member: Member;
  row: number;
  step: number;
  heading: number;
  flip: boolean;
  power: number;
  /** Whether it is no more than a light left behind. */
  isGhost: boolean;
};

/** Paints a game with a beam that draws lines, as `gaze` has it seen. */
export function wiresOf(
  kit: Kit,
  { gaze, before }: { gaze: Gaze; before: Painter | null },
  beam: Beam,
): Painter {
  const { cast, design, goes, palette, rolls, sheet } = kit;
  const { wide, tall } = design.board;
  const { field, holds, walls, swell, isBent, isOnce, leaves } = gaze;
  const isDeep = walls > 0;
  const net =
    isBent || isDeep
      ? rolls.among('net', ['lanes', 'net'] as const)
      : rolls.weighed<(typeof NETS)[number]>('net', [
          ['none', 3],
          ['net', 1],
        ]);
  const step = rolls.among('net/step', [2, 3]);
  const seed = rolls.whole('wires/seed', 0, 9999);

  /** Draws from place to place of the board, in as many parts as the way it is seen asks for. */
  const run = (
    sight: Sight,
    from: Spot,
    to: Spot,
    high: number,
    ink: number,
    power: number,
  ): void => {
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const cells = Math.max(Math.abs(dx), Math.abs(dy));
    const parts = isBent ? Math.ceil(cells * (isOnce ? 1 : 3)) : 1;
    let last = sight(from.x, from.y, high);
    for (let n = 1; n <= parts; n += 1) {
      const share = n / parts;
      const next = sight(from.x + dx * share, from.y + dy * share, high);
      if (last !== null && next !== null) beam.line(last, next, ink, power);
      last = next;
    }
  };

  /** The lines of a net across so many cells, or about `at` where the board goes on for ever. */
  const linesIn = (many: number, isRound: boolean, at: number): number[] => {
    if (!isRound || isOnce) {
      return Array.from(
        { length: Math.floor(many / step) + 1 },
        (_, n) => n * step,
      );
    }
    const from = Math.floor(at / step) * step;
    return Array.from(
      { length: Math.ceil((AROUND * 2) / step) },
      (_, n) => from - AROUND + n * step,
    );
  };

  const layNet = (sight: Sight, you: Spot): void => {
    const ink = INK.sky + 22;
    const [columns, rows] = [
      linesIn(wide, goes.across, you.x),
      linesIn(tall, goes.along, you.y),
    ];
    const [left, right] = [columns[0] ?? 0, columns.at(-1) ?? wide];
    const [top, foot] = [rows[0] ?? 0, rows.at(-1) ?? tall];
    if (net !== 'none') {
      for (const x of columns) {
        run(sight, { x, y: top }, { x, y: foot }, 0, ink, 0.4);
      }
    }
    if (net === 'net') {
      for (const y of rows) {
        run(sight, { x: left, y }, { x: right, y }, 0, ink, 0.4);
      }
    }
    if (design.board.wall !== 0 && design.laws.edges === 'wall') return;
    // A board that goes on for ever has no edge to be drawn.
    if (gaze.horizonOf !== null && goes.along) return;
    const [nw, se] = [
      { x: 0, y: 0 },
      { x: wide, y: tall },
    ];
    const [ne, sw] = [
      { x: wide, y: 0 },
      { x: 0, y: tall },
    ];
    run(sight, nw, ne, 0, INK.dim, 0.6);
    run(sight, sw, se, 0, INK.dim, 0.6);
    if (isOnce) return;
    run(sight, nw, sw, 0, INK.dim, 0.6);
    run(sight, ne, se, 0, INK.dim, 0.6);
  };

  const layStars = (seconds: number, turn: number, foot: number): void => {
    for (let n = 0; n < 34; n += 1) {
      const across = (speckle(n, 1, seed) + 4 - turn * 2) % 1;
      const y = field.y + speckle(n, 2, seed) * (foot - field.y);
      const power = 0.35 + 0.25 * Math.sin(seconds * 3 + n);
      beam.point({ x: field.x + across * field.wide, y }, INK.dim, power);
    }
  };

  /** Hills along the horizon, the same all the way round. */
  const layHills = (y: number, turn: number): void => {
    const many = 24;
    const wideOf = (field.wide * 2) / many;
    const heightAt = (n: number): number =>
      Math.max(0, speckle(((n % many) + many) % many, 5, seed) * 34 - 9);
    const gone = turn * many;
    const first = Math.floor(gone);
    for (let n = first; n <= first + many / 2 + 1; n += 1) {
      const x = field.x + (n - gone) * wideOf;
      const from = { x, y: y - heightAt(n) };
      const to = { x: x + wideOf, y: y - heightAt(n + 1) };
      beam.line(from, to, INK.sky + 22, 0.6);
    }
    beam.line(
      { x: field.x, y },
      { x: field.x + field.wide, y },
      INK.sky + 22,
      0.45,
    );
  };

  /** A side, and the same beyond each edge the board goes on past. */
  const seenAgain = (side: Side): Side[] => {
    if (isOnce) return [side];
    const { from, to, kind } = side;
    return (goes.along ? [0, -tall, tall] : [0]).flatMap((dy) =>
      (goes.across ? [0, -wide, wide] : [0]).map((dx) => ({
        from: { x: from.x + dx, y: from.y + dy },
        to: { x: to.x + dx, y: to.y + dy },
        kind,
      })),
    );
  };

  const layContours = (
    sight: Sight,
    sides: readonly Side[],
    isDark: (x: number, y: number) => boolean,
  ): void => {
    for (const { from, to, kind } of sides.flatMap(seenAgain)) {
      if (isDark((from.x + to.x) / 2, (from.y + to.y) / 2)) continue;
      const isTall = cast[kind]?.isTall === true;
      const ink = inkOf(palette.rowOf(kind), SLOT.main);
      const high = isTall ? walls : 0;
      run(sight, from, to, high, ink, isTall ? 1 : 0.55);
      if (!isTall || !isDeep) continue;
      run(sight, from, to, 0, ink, 0.4);
      for (const { x, y } of [from, to]) {
        const [head, foot] = [sight(x, y, walls), sight(x, y, 0)];
        if (head === null || foot === null) continue;
        beam.line(head, foot, ink, 0.3);
        beam.point(head, ink, 0.35);
      }
    }
  };

  /** Draws a thing in its own lines, on the board or stood up from it. */
  const draw = (
    sight: Sight,
    { x, y, member, row, step: beat, heading, flip, power, isGhost }: Drawn,
  ): void => {
    const seen = sight(x, y, 0);
    if (seen === null) return;
    const isRound = sheet.facing(member.thing) === 'round';
    const reach = member.reach * swell * (holds === 'flat' ? 1.25 : 1);
    const side = seen.size * reach;
    // The lines of what is small lie so close that they light each other.
    const bright = power * Math.min(1, 0.4 + side / 40);
    if (side < 5 || (member.reach < 0.6 && member.kind.form === 'tile')) {
      const power = Math.min(1.2, 0.35 + side / 8);
      beam.point(seen, inkOf(row, SLOT.main), power);
      return;
    }
    const isLaid = holds === 'flat' || (holds === 'squat' && isRound);
    const angle =
      (isRound ? (heading / HEADINGS) * TURN : 0) +
      (isLaid ? 0 : (seen.turn ?? 0));
    const [cosine, sine] = [Math.cos(angle), Math.sin(angle)];
    const foot = seen.y - (holds === 'squat' ? side * 0.35 : 0);
    for (const { points, ink } of sheet.lined(member.thing, {
      step: beat,
      heading,
    })) {
      // Of what is small only its outline is told from a blot.
      const isMain = ink === SLOT.main;
      if (!isMain && (isGhost || side < 14)) continue;
      const slot = ink === SLOT.dark ? SLOT.light : ink;
      let last: Spot | null = null;
      for (const [px, py] of points) {
        const across = (px * cosine - py * sine) * (flip ? -1 : 1);
        const down = px * sine + py * cosine;
        const next: Spot | null = isLaid
          ? sight(x + (across * reach) / 2, y + (down * reach) / 2, 0.1)
          : { x: seen.x + (across * side) / 2, y: foot + (down * side) / 2 };
        if (last !== null && next !== null) {
          beam.line(
            last,
            next,
            inkOf(row, slot),
            isMain ? bright : bright * 0.7,
          );
        }
        last = next;
      }
    }
  };

  /** What a body is and what light it leaves behind it, the last places it was at. */
  const drawnOf = (actor: Actor, seconds: number): Drawn[] => {
    const { went, x, y, member } = actor;
    // What is wanted lights up now and then; what the beam goes over twice is the player.
    const isGleaming = gleamOf(member, actor, seconds) !== null;
    const power = member.id === YOU || isGleaming ? 1.5 : 1;
    const own = { ...actor, power, isGhost: false };
    const pace = Math.abs(went.x) + Math.abs(went.y);
    // What is slow is still where it was, and would only light itself up.
    if (pace < 0.1) return [own];
    return [
      own,
      ...[0.5, 0.9, 1.3].map((back, n) => ({
        ...own,
        x: x - (went.x / pace) * back,
        y: y - (went.y / pace) * back,
        power: 0.3 - n * 0.09,
        isGhost: true,
      })),
    ];
  };

  const layThings = (
    sight: Sight,
    { scene, actors }: Shown,
    isDark: (x: number, y: number) => boolean,
  ): void => {
    const { game, world, seconds } = scene;
    const each = (spot: Spot, put: (at: Spot) => void): void => {
      if (isDark(spot.x, spot.y)) return;
      if (isOnce) put(spot);
      else eachPlace(kit, scene, spot, put);
    };
    for (const [cell, kind] of world.tiles.entries()) {
      const member = cast[kind];
      if (kind === 0 || member === undefined || member.texture !== null) {
        continue;
      }
      const spot = {
        x: (cell % game.wide) + 0.5,
        y: Math.floor(cell / game.wide) + 0.5,
      };
      each(spot, (at) => {
        draw(sight, {
          ...at,
          member,
          row: palette.rowOf(kind),
          step: Math.floor(seconds * 5 + cell) % 4,
          heading: 8,
          flip: false,
          power: 0.8 + (gleamOf(member, spot, seconds) === null ? 0 : 0.7),
          isGhost: false,
        });
      });
    }
    let last: Spot | null = null;
    const tailInk = inkOf(palette.rowOf(0), SLOT.shade);
    for (const spot of tailOf(scene)) {
      const isNext =
        last !== null &&
        Math.abs(last.x - spot.x) + Math.abs(last.y - spot.y) < 2;
      if (last !== null && isNext && !isDark(spot.x, spot.y)) {
        run(sight, last, spot, 0, tailInk, 1);
        const at = sight(spot.x, spot.y, 0);
        if (at !== null) beam.point(at, tailInk, 0.9);
      }
      last = spot;
    }
    for (const actor of actors) {
      if (actor.isHidden || actor.member.id === leaves) continue;
      for (const one of drawnOf(actor, seconds)) {
        each(one, (at) => {
          draw(sight, { ...one, ...at });
        });
      }
    }
  };

  return (canvas, shown) => {
    const { scene } = shown;
    const { seconds, marks } = scene;
    const sight = gaze.sightOf(shown);
    const isDark = darkOf(kit, shown);
    beam.within(field);
    const horizon = gaze.horizonOf?.(shown) ?? null;
    layStars(seconds, horizon?.turn ?? 0, horizon?.y ?? field.y + field.tall);
    if (horizon !== null) layHills(horizon.y, horizon.turn);
    if (design.laws.dark === 0) layNet(sight, playerSpot(scene, shown.actors));
    layContours(sight, contoursOf(kit, scene), isDark);
    layThings(sight, shown, isDark);
    for (const { x, y, ink, size } of sparksOf(kit, marks)) {
      const seen = sight(x, y, 0.4);
      if (seen !== null) beam.point(seen, ink, Math.min(1.5, size * 8));
    }
    for (const pop of writtenOver(kit, shown)) {
      const seen = sight(pop.x, pop.y, 1);
      if (seen === null) continue;
      kit.font.write(canvas, pop.text, seen, { ink: pop.ink, align: 'middle' });
    }
    before?.(canvas, shown);
  };
}
