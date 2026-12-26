/**
 * Prints what machines say of themselves, to be read by somebody who means to
 * play them: title, maker, story, and each line of the card under its rebus.
 *
 *     npx tsx src/arcade/scripts/read-cards.ts [--from 0] [--many 10] [--count]
 *
 * With `--count` it prints how often titles and players come up twice instead.
 */
import { parseArgs } from 'node:util';

import { rollsOf } from '@/arcade/shared/rolls';
import {
  type CardLine,
  compile,
  invent,
  type Words,
  wordsOf,
} from '@/arcade/entities/game';

const { values } = parseArgs({
  options: {
    from: { type: 'string', default: '0' },
    many: { type: 'string', default: '10' },
    count: { type: 'boolean', default: false },
  },
});

/** What the machine of that number says; null where its dice make no game. */
function wordsAt(n: number): Words | null {
  const rolls = rollsOf(String(n));
  const genome = invent(rolls);
  const design = genome === null ? null : compile(genome, rolls);
  return design && wordsOf({ design, rolls: rolls.under('words') });
}

const write = (line: string): void => {
  process.stdout.write(`${line}\n`);
};

const rebusOf = ({ shows }: CardLine, { names }: Words): string =>
  shows
    .map((shown) =>
      'kind' in shown ? `[${names[shown.kind]?.one ?? '?'}]` : shown.sign,
    )
    .join(' ');

function printed(n: number, words: Words): string {
  const { title, maker, vintage, story, card, victory, defeat } = words;
  return [
    `#${String(n)}  ${title}   (${maker}, ${String(vintage)})`,
    ...story.map((line) => `    ${line}`),
    ...card.flatMap((line) => [
      `  * ${line.says}`,
      `      ${rebusOf(line, words)}`,
    ]),
    `    ${victory} / ${defeat}`,
    '',
  ].join('\n');
}

/** How many of `all` there are of each, the most first. */
function counted(all: readonly string[]): ReadonlyArray<[string, number]> {
  const counts = new Map<string, number>();
  for (const one of all) counts.set(one, (counts.get(one) ?? 0) + 1);
  return [...counts].toSorted(([, one], [, other]) => other - one);
}

const said: Array<{ n: number; words: Words }> = [];
for (let n = Number(values.from); said.length < Number(values.many); n += 1) {
  const words = wordsAt(n);
  if (words !== null) said.push({ n, words });
}

if (values.count) {
  const titles = counted(said.map(({ words }) => words.title));
  const players = counted(said.map(({ words }) => words.names[0]?.one ?? '?'));
  const twice = titles.filter(([, times]) => times > 1);
  write(`${String(titles.length)} titles on ${String(said.length)}`);
  for (const [name, times] of [...twice, ...players]) {
    write(`${String(times).padStart(5)}  ${name}`);
  }
} else {
  for (const { n, words } of said) write(printed(n, words));
}
