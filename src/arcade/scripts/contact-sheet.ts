/**
 * Paints machines' glasses side by side into one PNG under `tmp/`, a machine a
 * row: its sign, its title, its card, and its game at a few moments of a play.
 *
 *     npx tsx src/arcade/scripts/contact-sheet.ts 1,2,3 [--of LAMPS] [--view tunnel] [--chip vector] [--out sheet] [--scale 2]
 *
 * `--of` is a sample design; without it each number's own game is invented.
 */
import { parseArgs } from 'node:util';

import { blankGlass, type Glass } from '@/arcade/shared/glass';
import { type Rolls, rollsOf } from '@/arcade/shared/rolls';
import {
  begin,
  type Design,
  gameOf,
  isUnderWay,
  tick,
} from '@/arcade/entities/game';
import { moveOf, NOVICE, planning } from '@/arcade/entities/game/critic';
import { DESIGNS } from '@/arcade/entities/game/engine/designs.test-kit';
import { compile, invent } from '@/arcade/entities/game/grammar';
import type { Mark, Scene } from '@/arcade/features/picture';
import { CHIPS } from '@/arcade/features/picture/hardware';
import { VIEWS } from '@/arcade/features/picture/kit';
import { pictureOf } from '@/arcade/features/picture/show';

import { writeSheet } from './lib/sheet';
import { tongueFor, wordsFor } from './lib/stand-ins';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    of: { type: 'string' },
    view: { type: 'string' },
    chip: { type: 'string' },
    out: { type: 'string', default: 'contact-sheet' },
    scale: { type: 'string', default: '1' },
    at: { type: 'string', default: '3,8' },
    only: { type: 'string' },
    tongue: { type: 'string' },
  },
});

/** `name` where it is one of `all`'s keys. */
function named<T extends string>(
  all: Record<T, unknown>,
  name?: string,
): T | undefined {
  const isKey = (one: string): one is T => Object.hasOwn(all, one);
  if (name === undefined || isKey(name)) return name;
  throw new Error(`None of ${Object.keys(all).join(', ')}: ${name}`);
}

/** The first game the machine's dice make that can be played. */
function invented(rolls: Rolls): Design {
  for (let n = 0; n < 200; n += 1) {
    const dice = rolls.under(`try/${String(n)}`);
    const genome = invent(dice);
    const design = genome === null ? null : compile(genome, dice);
    if (design !== null) return design;
  }
  throw new Error('No game came of 200 throws');
}

/** The scenes of a play of `design` so many seconds in, the last of them with a line over it. */
function played(
  design: Design,
  seed: number,
  moments: readonly number[],
): Scene[] {
  const game = gameOf(design);
  const player = planning(game, NOVICE, seed);
  const scenes: Scene[] = [];
  let world = begin(game, seed);
  let marks: Mark[] = [];
  let input = 0;
  for (let gone = 0; scenes.length < moments.length; gone += 1) {
    const moment = Math.round((moments[scenes.length] ?? 0) * 30);
    if (gone >= moment) {
      scenes.push({
        show: 'game',
        seconds: gone / 30,
        game,
        world,
        since: 0.6,
        marks,
        over: null,
      });
      if (scenes.length === moments.length) break;
      world = begin(game, seed);
      gone = -1;
      marks = [];
      continue;
    }
    if (!isUnderWay(world)) world = begin(game, seed + gone);
    if (gone % moveOf(design) === 0) input = player(world);
    marks = marks
      .map((mark) => ({ ...mark, ago: mark.ago + 1 / 30 }))
      .filter(({ ago }) => ago < 1);
    tick(game, world, input, (what, kind, x, y) => {
      marks.push({ what, kind, x, y, ago: 0 });
    });
  }
  return scenes;
}

const fixed = {
  chip: named(CHIPS, values.chip),
  view: VIEWS.find((view) => view === values.view),
};
const sample = named(DESIGNS, values.of);
const moments = values.at.split(',').map(Number);

const rows = (positionals[0] ?? '1,2,3').split(',').map((number): Glass[] => {
  const rolls = rollsOf(number);
  const design =
    sample === undefined ? invented(rolls.under('game')) : DESIGNS[sample];
  const words = wordsFor(design, rolls.under('words'));
  const picture = pictureOf(
    {
      design,
      words,
      tongue: rolls.happens(
        'tongue',
        values.tongue === undefined ? 0.2 : Number(values.tongue),
      )
        ? tongueFor(rolls.under('tongue'))
        : null,
      rolls: rolls.under('look'),
    },
    fixed,
  );
  const scenes: Scene[] = [
    { show: 'title', prompt: 'PRESS BUTTON', seconds: 5.2 },
    { show: 'card', kin: 'HALF WAY TO NOWHERE', seconds: 1 },
    ...played(design, Number(number) || 1, moments),
  ];
  const sign = blankGlass(320, 80);
  picture.marquee(sign);
  const stood = blankGlass(320, 240);
  stood.pixels.set(sign.pixels, 320 * 80 * 4);
  return [
    ...(values.only === undefined ? [stood] : []),
    ...scenes
      .filter(({ show }) => values.only === undefined || show === values.only)
      .map((scene) => {
        const glass = blankGlass(320, 240);
        picture.paint(scene, glass);
        return glass;
      }),
  ];
});
const path = `tmp/${values.out}.png`;
writeSheet(path, rows, Number(values.scale));
console.log(path);
