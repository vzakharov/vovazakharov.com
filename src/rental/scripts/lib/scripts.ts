/**
 * The scripts `pnpm on:gpu` may send to a rented card: those that draw in a
 * browser for minutes. `check:shaders` is not among them, being over in seconds.
 */

import { z } from 'zod';

type Sent = {
  /** The sites whose export it plays, built before anything is rented. */
  build?: string;
  /** What it is always given: to take that export as it is. */
  args?: readonly string[];
};

const EXPORTED: Sent = { build: 'vova', args: ['--no-build'] };

export const SCRIPTS = {
  'time:cube': {},
  'scenes:cube': {},
  'arcade:cube': {},
  'beings:cube': {},
  'creature:cube': {},
  'death:cube': {},
  'door:cube': {},
  'gallery:cube': {},
  'grip:cube': {},
  'hands:cube': {},
  'hint:cube': {},
  'mannequin:cube': {},
  'outside:cube': {},
  'pill:cube': {},
  'play:cube': {},
  'portal:cube': {},
  'restroom:cube': {},
  'rehearse:arcade': {},
  'rehearse:attack': {},
  'rehearse:cube': {},
  'rehearse:cubon': {},
  'rehearse:drawing': {},
  'rehearse:pack': {},
  'rehearse:refuge': {},
  'rehearse:rooms': {},
  'rehearse:score': {},
  'rehearse:tax': {},
  'rehearse:waking': {},
  'play:island': EXPORTED,
  'play:mushrooms': EXPORTED,
  'shoot:island': EXPORTED,
} satisfies Record<string, Sent>;

const isListed = (name: string): name is keyof typeof SCRIPTS =>
  Object.hasOwn(SCRIPTS, name);

export const scriptSchema = z
  .string()
  .refine(isListed, `not one of: ${Object.keys(SCRIPTS).join(', ')}`);

/** What a dispatch carries a script's arguments as. */
export const argsSchema = z
  .string()
  .transform((text, context): unknown => {
    try {
      return JSON.parse(text);
    } catch {
      context.addIssue('not JSON');
      return z.NEVER;
    }
  })
  .pipe(z.array(z.string()));

/** `pnpm`'s arguments for running `name` with `args`. */
export function commandOf(
  name: keyof typeof SCRIPTS,
  args: readonly string[],
): string[] {
  const { args: always = [] }: Sent = SCRIPTS[name];
  return ['run', name, ...always, ...args];
}

/** The site to build before running `name`, if it plays an export. */
export const buildOf = (name: keyof typeof SCRIPTS): string | undefined => {
  const { build }: Sent = SCRIPTS[name];
  return build;
};
