import type { WithWidth } from '@/kernel/shared/typings';

import { clamp01 } from '@/scene/shared/lib/ease';
import type { Point } from '@/scene/shared/lib/plane';

import type { Inked } from '@/cube/shared/backend-protocol';
import type { Pen } from '@/cube/shared/lettering';
import { colourBetween, cssRgb, hex } from '@/cube/shared/lib/colour';

import type { Place, Sides } from './ink-line';
import type { Nib, Thread } from './ink-nibs';
import { cellAt, heightAt } from './ink-rolls';
import { SHEET_TONE } from './sheet-paper';

/** The tones an ink is laid in; tone 0 leaves the paper bare. */
const TONES = 8;
/** How far from the thinnest tone to the thickest an ink is of its own colour. */
const OWN = 0.75;

/** The colours of `ink` under a nib, tone by tone, from its thinnest on the paper to its thickest. */
export function tonesOf({ ink }: Inked, { shows, keeps }: Nib): string[] {
  const own = hex(ink);
  const thin = colourBetween(own, SHEET_TONE, shows);
  const thick = colourBetween([0, 0, 0], own, keeps);
  return Array.from({ length: TONES + 1 }, (_, tone) => {
    const share = tone / TONES;
    return cssRgb(
      share < OWN
        ? colourBetween(thin, own, share / OWN)
        : colourBetween(own, thick, (share - OWN) / (1 - OWN)),
    );
  });
}

/** The place `off` of the line's width to the side of `place`. */
const aside = (
  { x, y, acrossX, acrossY, width }: Place,
  off: number,
): Point => ({
  x: x + acrossX * width * off,
  y: y + acrossY * width * off,
});

/** A stretch of a thread of one tone and one width. */
type Run = WithWidth & { tone: number; path: [Point, ...Point[]] };

/** A thread of the line through `places`, run after run, and none where it leaves the paper bare. */
function runsOf(
  places: readonly Place[],
  { gains, skips, grain }: Nib,
  { covers, beside, inks, bite }: Thread,
): Run[] {
  const runs: Run[] = [];
  let run: Run | undefined;
  for (const [k, from] of places.entries()) {
    const next = places[k + 1];
    if (next === undefined) break;
    const { haste, flow } = from;
    const to = aside(next, beside);
    const height = grain === null ? cellAt(to) : heightAt(to, grain);
    const share =
      inks -
      gains.slow * haste +
      gains.flow * flow -
      (1 - height) * bite * (skips.slow + skips.more * haste * haste);
    const tone = Math.round(clamp01(share) * TONES);
    const width = Math.round(from.width * covers * 5) / 5;
    if (run?.tone === tone && run.width === width) {
      run.path.push(to);
    } else {
      run = { tone, width, path: [aside(from, beside), to] };
      runs.push(run);
    }
  }
  return runs.filter(({ tone }) => tone > 0);
}

/** Strokes `runs`, all of them of one tone and width, as one path. */
function strokeRuns(
  context: Pen,
  runs: readonly [Run, ...Run[]],
  tones: readonly string[],
): void {
  const [{ tone, width }] = runs;
  context.beginPath();
  for (const { path } of runs) {
    for (const [k, { x, y }] of path.entries()) {
      if (k === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
  }
  context.lineWidth = width;
  context.strokeStyle = tones[tone] ?? '';
  context.stroke();
}

/** Lays the threads of `nib` through `places`, a run at a time, in `tones`. */
export function inkThreads(
  context: Pen,
  places: readonly Place[],
  nib: Nib,
  tones: readonly string[],
): void {
  for (const thread of nib.threads) {
    for (const run of runsOf(places, nib, thread)) {
      strokeRuns(context, [run], tones);
    }
  }
}

/**
 * As `inkThreads`, each thread through the places on its own side, and what is
 * of one tone and width all at once: a grain breaks a line up into so many runs
 * that a canvas would be slow to stroke them one by one.
 */
export function inkSides(
  context: Pen,
  { left, right }: Sides,
  nib: Nib,
  tones: readonly string[],
): void {
  const alike = new Map<string, [Run, ...Run[]]>();
  for (const thread of nib.threads) {
    for (const run of runsOf(thread.beside < 0 ? left : right, nib, thread)) {
      const key = `${run.tone}/${run.width}`;
      const others = alike.get(key);
      if (others === undefined) alike.set(key, [run]);
      else others.push(run);
    }
  }
  for (const runs of alike.values()) strokeRuns(context, runs, tones);
}
