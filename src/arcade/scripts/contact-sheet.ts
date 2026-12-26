/**
 * Paints machines' glasses side by side into one PNG under `tmp/`, a machine a
 * row: its sign, its title, its card, and its game at a few moments of a play.
 *
 *     npx tsx src/arcade/scripts/contact-sheet.ts 1,2,3 [--view tunnel] [--chip vector] [--out sheet] [--scale 2]
 */
import { parseArgs } from 'node:util';

import { blankGlass, type Glass } from '@/arcade/shared/glass';
import { type Rolls, rollsOf } from '@/arcade/shared/rolls';
import {
  begin,
  compile,
  type Design,
  gameOf,
  invent,
  isUnderWay,
  moveOf,
  NOVICE,
  planning,
  tick,
  wordsOf,
} from '@/arcade/entities/game';
import {
  CHIPS,
  type Mark,
  pictureOf,
  type Scene,
  VIEWS,
} from '@/arcade/features/picture';

import { writeSheet } from './lib/sheet';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    view: { type: 'string' },
    chip: { type: 'string' },
    out: { type: 'string', default: 'contact-sheet' },
    scale: { type: 'string', default: '1' },
    at: { type: 'string', default: '3,8' },
    only: { type: 'string' },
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
  const marks: Mark[] = [];
  const mark: Parameters<typeof tick>[3] = (what, kind, x, y) => {
    marks.push({ what, kind, x, y, ago: 0 });
  };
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
        marks: [...marks],
        over: null,
      });
      if (scenes.length === moments.length) break;
      world = begin(game, seed);
      gone = -1;
      marks.length = 0;
      continue;
    }
    if (!isUnderWay(world)) world = begin(game, seed + gone);
    if (gone % moveOf(design) === 0) input = player(world);
    const aged = marks
      .map((one) => ({ ...one, ago: one.ago + 1 / 30 }))
      .filter(({ ago }) => ago < 1);
    marks.splice(0, marks.length, ...aged);
    tick(game, world, input, mark);
  }
  return scenes;
}

const fixed = {
  chip: named(CHIPS, values.chip),
  view: VIEWS.find((view) => view === values.view),
};
const only = values.only?.split(',');
const moments = values.at.split(',').map(Number);

const rows = (positionals[0] ?? '1,2,3').split(',').map((number): Glass[] => {
  const rolls = rollsOf(number);
  const design = invented(rolls.under('game'));
  const words = wordsOf({ design, rolls: rolls.under('words') });
  const picture = pictureOf(
    {
      design,
      words,
      glyphs: null,
      rolls: rolls.under('look'),
    },
    fixed,
  );
  const scenes: Scene[] = [
    { show: 'title', prompt: 'PRESS BUTTON', seconds: 5.2 },
    { show: 'card', foot: 'HALF WAY TO NOWHERE', seconds: 1 },
    ...played(design, Number(number) || 1, moments),
  ];
  const sign = blankGlass(320, 80);
  picture.marquee(sign);
  const stood = blankGlass(320, 240);
  stood.pixels.set(sign.pixels, 320 * 80 * 4);
  return [
    ...(only === undefined ? [stood] : []),
    ...scenes
      .filter(({ show }) => only?.includes(show) ?? true)
      .map((scene) => {
        const glass = blankGlass(320, 240);
        picture.paint(scene, glass);
        return glass;
      }),
  ];
});
const path = `tmp/${values.out}.png`;
writeSheet(path, rows, Number(values.scale));
process.stdout.write(`${path}\n`);
