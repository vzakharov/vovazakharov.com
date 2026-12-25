/**
 * Builds the bench into one HTML file, `tmp/arcade-bench/index.html`, with the
 * known games and the first new ones the critic likes.
 *
 *     npx tsx src/arcade/scripts/bench/build.ts [--fresh]
 *
 * The critic's choices are kept in `tmp/arcade-bench/games.json` until `--fresh`.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import { build } from 'esbuild';
import { z } from 'zod';

import {
  ANCESTORS,
  invent,
  NOVICES,
  spell,
  tune,
} from '@/arcade/entities/game';
import { rollsOf } from '@/arcade/shared/rolls';

import { CRITIC_SEED } from './asks';
import { cabinetOf } from './cabinet';

const OUT = 'tmp/arcade-bench';
const HERE = 'src/arcade/scripts/bench';

/** How many numbers a known game is tried with, and how many new ones are listed. */
const TRIED = 8;
const FRESH = 14;

const Games = z.object({
  classics: z.array(z.object({ name: z.string(), text: z.string() })),
  fresh: z.array(z.object({ name: z.string(), text: z.string() })),
});

/** The first number with which a known game is a game, or the first at all. */
function classicOf([name, genome]: (typeof KNOWN)[number]) {
  let first = '';
  for (let nth = 1; nth <= TRIED; nth += 1) {
    const number = String(nth);
    const tuned = tune(genome, rollsOf(number), CRITIC_SEED);
    if (tuned === null) continue;
    const text = spell(genome, { number, heat: tuned.heat });
    first ||= text;
    const { fault, novices } = tuned.verdict;
    if (fault === null && novices > 0) return { name, text };
  }
  console.log(`${name}: no number of ${String(TRIED)} makes it a game`);
  return { name, text: first };
}

const KNOWN = Object.entries(ANCESTORS);

function chosen(): z.infer<typeof Games> {
  const kept = `${OUT}/games.json`;
  if (existsSync(kept) && !process.argv.includes('--fresh')) {
    return Games.parse(JSON.parse(readFileSync(kept, 'utf8')));
  }
  const fresh: Array<{ name: string; text: string }> = [];
  for (let nth = 1; fresh.length < FRESH; nth += 1) {
    const rolls = rollsOf(String(nth));
    const genome = invent(rolls);
    const tuned = genome === null ? null : tune(genome, rolls, CRITIC_SEED);
    if (genome === null || tuned === null) continue;
    const { fault, novices } = tuned.verdict;
    if (fault !== null || novices === 0 || novices === NOVICES) continue;
    const text = spell(genome, { number: String(nth), heat: tuned.heat });
    const made = cabinetOf(text);
    if ('words' in made) fresh.push({ name: made.words.title, text });
  }
  const games = { classics: KNOWN.map((known) => classicOf(known)), fresh };
  writeFileSync(kept, JSON.stringify(games, null, 2));
  return games;
}

async function bundled(
  entry: string,
  define: Record<string, string> = {},
): Promise<string> {
  const { outputFiles } = await build({
    entryPoints: [`${HERE}/${entry}`],
    bundle: true,
    format: 'iife',
    target: 'es2023',
    write: false,
    define,
    tsconfig: 'tsconfig.json',
  });
  return outputFiles[0]?.text ?? '';
}

mkdirSync(OUT, { recursive: true });
const { classics, fresh } = chosen();
const critic = await bundled('critic.ts');
const page = await bundled('page.ts', {
  CRITIC_SCRIPT: JSON.stringify(critic),
  CLASSICS: JSON.stringify(classics),
  FRESH: JSON.stringify(fresh),
});
const html = readFileSync(`${HERE}/page.html`, 'utf8').replace('/*PAGE*/', () =>
  page.replaceAll('</script', String.raw`<\/script`),
);
writeFileSync(`${OUT}/index.html`, html);
console.log(`${OUT}/index.html, ${String(Math.round(html.length / 1024))} KB`);
for (const { name, text } of [...classics, ...fresh]) {
  console.log(name.padEnd(18), text);
}
