/**
 * What each of the cube's rehearsals is about, and so which of them a change
 * can affect. They all open the one page over the one Worker, so what their
 * code imports tells them apart only by their own scripts; `SUBJECTS` says
 * which of the page's code is some of theirs alone.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';

import { CODE, reachOf, tree } from './test-reach.ts';

// test-reads: package.json src/masd.json .github/workflows/rehearsals.yml

/** What every rehearsal opens: the page, the layout around it, and the Worker as the rig runs it. */
const PLAYED = [
  'sites/vova/app/(game)/cube/page.tsx',
  'sites/vova/app/(game)/layout.tsx',
  'src/cube-backend/scripts/lib/rehearsal-worker.ts',
];

/** The pages that one of them alone opens as well. */
const ALSO_OPENS: Partial<Record<string, string[]>> = {
  score: ['sites/vova/app/(game)/cube/arcade/page.tsx'],
};

/** What they all stand on and no import shows. */
const GROUND = [
  /^pnpm-lock\.yaml$/,
  /^\.npmrc$/,
  /^(?:sites\/vova\/)?tsconfig[^/]*\.json$/,
  /^sites\/vova\/next\.config\.ts$/,
  /^backends\/cube\//,
  /^styles\//,
  /^scripts\/in-site\.sh$/,
];

const REVENANTS = ['attack', 'cube', 'pack', 'refuge'];
const DRAWINGS = ['cubon', 'drawing'];
const ARCADES = ['arcade', 'score'];

/**
 * The directories whose code only some of the rehearsals play. **A directory
 * named here leaves the others out, so name one only when what it does shows in
 * those alone**: code under none of them is every rehearsal's.
 */
export const SUBJECTS: Record<string, readonly string[]> = {
  'src/arcade/': ARCADES,
  'src/cube/pages/arcade/': ARCADES,
  'src/cube/pages/cube/arcade/': ARCADES,
  'src/cube/widgets/arcade-link/': ARCADES,
  'src/cube-backend/features/orders/scores/': ARCADES,
  'src/cube-backend/features/beings/': REVENANTS,
  'src/cube/features/happenings/being/': REVENANTS,
  'src/cube-backend/features/orders/matches/': [...REVENANTS, 'tax'],
  'src/cube/pages/cube/matches/': [...REVENANTS, 'tax'],
  'src/cube-backend/features/orders/cubons/': DRAWINGS,
  'src/cube-backend/features/orders/drawings/': DRAWINGS,
  'src/cube-backend/shared/cubon-seals/': DRAWINGS,
  'src/cube-backend/shared/tending/': DRAWINGS,
  'src/cube/features/cubons/': DRAWINGS,
  'src/cube/features/paper/': DRAWINGS,
  'src/cube/pages/cube/pinned/': DRAWINGS,
  'src/cube-backend/features/orders/lots/': ['refuge', 'rooms', 'tax'],
  'src/cube/pages/cube/sale/': ['refuge', 'rooms', 'tax'],
  'src/cube/features/talk/': ['talk'],
  'src/cube/features/voice/': ['attack', 'cube', 'talk'],
};

const PREFIX = 'rehearse:';
const ENTRY = /\S+\/rehearse-[\w-]+\.ts/;

/** Each rehearsal's own script, by its name, as `package.json` runs it. */
export function rehearsals(): Map<string, string> {
  const { scripts } = z
    .object({ scripts: z.record(z.string(), z.string()) })
    .parse(JSON.parse(readFileSync('package.json', 'utf8')));
  return new Map(
    Object.entries(scripts)
      .filter(([name]) => name.startsWith(PREFIX))
      .map(([name, command]) => {
        const [entry] = ENTRY.exec(command) ?? [];
        if (entry === undefined) throw new Error(`${name} runs no rehearsal`);
        return [name.slice(PREFIX.length), entry];
      }),
  );
}

/** The rehearsals that need a card, as the workflow that plays the rest lists them. */
export const needingCard = (): string[] =>
  z
    .object({ env: z.object({ SLOW: z.string() }) })
    .parse(parse(readFileSync('.github/workflows/rehearsals.yml', 'utf8')))
    .env.SLOW.split(/\s+/);

/** A web worker's module, which its page names by address rather than by import. */
const WORKER = /new URL\(\s*'([^']+)',\s*import\.meta\.url/g;

const workersOf = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(WORKER)].map(([, name = '']) =>
    path.join(path.dirname(file), name),
  );

/** Every path the code of `roots` comes from, their web workers' included. */
function reachedFrom(roots: readonly string[]): Set<string> {
  const entries = new Set(roots);
  const reached = new Set<string>();
  for (const entry of entries) {
    for (const file of reachOf(entry).code) {
      if (reached.has(file)) continue;
      reached.add(file);
      if (CODE.test(file) && tree.has(file))
        for (const worker of workersOf(file)) entries.add(worker);
    }
  }
  return reached;
}

/** The apps the cube's Worker and page are made of, by `src/masd.json`. */
function appsOfCube(): Set<string> {
  const parents = z
    .record(z.string(), z.array(z.string()))
    .parse(JSON.parse(readFileSync('src/masd.json', 'utf8')));
  const apps = new Set(['cube-backend']);
  for (const app of apps)
    for (const parent of parents[app] ?? []) apps.add(parent);
  return apps;
}

const isScript = (file: string): boolean => file.includes('/scripts/');

/** A stylesheet or a shader takes in others by imports of its own, which nothing here follows. */
const UNFOLLOWED = /\.(?:scss|css|wgsl|wesl)$/;

/**
 * Why each rehearsal that a change to `changed` can affect is to be played:
 * the file that decided it. `isNewlyDependent` says whether the packages
 * installed have changed.
 */
export function affectedBy(
  changed: readonly string[],
  isNewlyDependent: boolean,
): Map<string, string> {
  const apps = appsOfCube();
  const ground = isNewlyDependent
    ? 'package.json'
    : changed.find((file) => GROUND.some((standsOn) => standsOn.test(file)));
  const isLoose = (file: string): boolean =>
    UNFOLLOWED.test(file) && apps.has(file.split('/')[1] ?? '');
  const reasons = new Map<string, string>();
  for (const [name, entry] of rehearsals()) {
    const reached = reachedFrom([
      entry,
      ...PLAYED,
      ...(ALSO_OPENS[name] ?? []),
    ]);
    const reason =
      ground ??
      changed.find((file) => {
        if (!reached.has(file) && !isLoose(file)) return false;
        if (isScript(file)) return true;
        const subject = Object.entries(SUBJECTS).find(([directory]) =>
          file.startsWith(directory),
        );
        return subject === undefined || subject[1].includes(name);
      });
    if (reason !== undefined) reasons.set(name, reason);
  }
  return reasons;
}
