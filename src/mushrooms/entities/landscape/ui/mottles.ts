/**
 * The ground's mottles: flattened patches a little lighter or deeper than the
 * ground round them, so the meadow reads as rolling. Each lies on the plane,
 * grown by a cell of the lawn (`cellLawn`), so a walk back finds the same
 * ones, and is drawn flat on the ground through each frame's view, fading
 * out before the brow, where the ground goes under.
 */

import type * as Phaser from 'phaser';

import type { Random } from '@/kernel/shared/lib/mulberry32';
import type { Angled } from '@/kernel/shared/typings';

import type { Point, Wide } from '@/scene/shared/lib/plane';

import { mix } from '@/mushrooms/shared/lib/colour';
import {
  distanceBetween,
  type WithMiddle,
} from '@/mushrooms/shared/lib/geometry';
import { smooth } from '@/mushrooms/shared/lib/motion';
import { between } from '@/mushrooms/shared/lib/random';
import {
  PALETTE,
  type Translucent,
} from '@/mushrooms/shared/ui/index.node-safe';
import {
  browDistance,
  DEPTHS,
  forwardOf,
  V_NEAR,
  type View,
  viewOf,
} from '@/mushrooms/shared/world';

export const MOTTLES_PER_CELL = 3;

/** How far across a mottle reaches from its middle, in the clump's size, and its reach along as a share of that. */
const ACROSS = [0.6, 1.4] as const;
const ALONG = [0.45, 0.85] as const;

/** A mottle's alpha, split over its two rings, and its share of the way from the ground toward the lit or the deep ground. */
const MOTTLE_ALPHA = 0.4;
const MOTTLE_TONE = 0.7;
/** How much wider a mottle's outer ring reaches than its inner one, so its edge is soft. */
export const SOFT_EDGE = 1.3;
/** How many points round a ring. */
const RING_STEPS = 16;
/** How far short of the brow a mottle's far edge, in the clump's size, starts fading out. */
const FADE_SPAN = 2;

/** The depth mottles are drawn at: over the ground's rows, under the brow that covers the ground past it. */
export const MOTTLE_DEPTH = (DEPTHS.ground + DEPTHS.brow) / 2;

/**
 * A mottle on the plane: its middle, how far it reaches across and along
 * from it, in the clump's size, turned `angle` radians on the plane, and
 * whether it is deep (`Deep`).
 */
export type Mottle = WithMiddle &
  Wide & {
    lengthways: number;
  } & Angled &
  Deep;
/** Whether a mottle is deeper than the ground or lighter. */
export type Deep = { deep: boolean };

/** A mottle drawn from `random` anywhere in the square `side` wide from `corner`, on the plane. */
export function mottleIn(random: Random, corner: Point, side: number): Mottle {
  const middle = {
    x: corner.x + random() * side,
    y: corner.y + random() * side,
  };
  const across = between(random, ...ACROSS);
  return {
    middle,
    across,
    lengthways: across * between(random, ...ALONG),
    angle: random() * Math.PI,
    deep: random() < 0.5,
  };
}

/** A mottle as a frame draws it: its two rings on the screen, outer first, its colour and each ring's alpha. */
export type ShownMottle = Translucent & {
  rings: readonly [Point[], Point[]];
  tint: number;
};

/** `mottle`'s outline `reach` times its size, on the plane. */
export function ringOf(
  { middle, across, lengthways, angle }: Mottle,
  reach: number,
): Point[] {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return Array.from({ length: RING_STEPS }, (_, step) => {
    const turn = (step / RING_STEPS) * Math.PI * 2;
    const [u, v] = [
      across * reach * Math.cos(turn),
      lengthways * reach * Math.sin(turn),
    ];
    return { x: middle.x + u * cos - v * sin, y: middle.y + u * sin + v * cos };
  });
}

/**
 * Where `view` draws `mottles`, flat on the ground. Dropped: one with any of
 * its outer ring nearer ahead than half `V_NEAR` (under the screen or behind
 * the eye), or wholly off it; one fades out as its far edge nears the brow
 * (`browDistance`).
 */
export function shownMottles(
  view: View,
  mottles: readonly Mottle[],
): ShownMottle[] {
  const { eye, width, height } = view;
  const forward = forwardOf(eye.heading);
  const brow = browDistance(view);
  return mottles.flatMap((mottle) => {
    const reach = mottle.across * SOFT_EDGE;
    const far = distanceBetween(eye, mottle.middle) + reach;
    const fade = 1 - smooth((far - (brow - FADE_SPAN)) / FADE_SPAN);
    if (fade <= 0) return [];
    const outer = ringOf(mottle, SOFT_EDGE);
    const ahead = ({ x, y }: Point) =>
      (x - eye.x) * forward.x + (y - eye.y) * forward.y;
    if (outer.some((point) => ahead(point) < V_NEAR / 2)) return [];
    const onScreen = (plane: readonly Point[]) =>
      plane.map((point) => viewOf(view, eye, point, 0));
    const drawn = onScreen(outer);
    const xs = drawn.map(({ x }) => x);
    const ys = drawn.map(({ y }) => y);
    const off =
      Math.max(...xs) < 0 ||
      Math.min(...xs) > width ||
      Math.max(...ys) < 0 ||
      Math.min(...ys) > height;
    if (off) return [];
    return [shownAs(mottle, [drawn, onScreen(ringOf(mottle, 1))], fade)];
  });
}

/**
 * `mottle` drawn as `rings`, its outer ring and its inner one wherever they
 * show: tinted toward the lit or the deep ground, at `fade` of its alpha.
 */
export function shownAs(
  { deep }: Deep,
  rings: ShownMottle['rings'],
  fade = 1,
): ShownMottle {
  const tone = deep ? PALETTE.groundDeep : PALETTE.groundLit;
  return {
    rings,
    tint: mix(PALETTE.ground, tone, MOTTLE_TONE),
    alpha: (MOTTLE_ALPHA / 2) * fade,
  };
}

/** `shown` into `graphics` cleared for them (`fillMottles`). */
export function paintMottles(
  graphics: Phaser.GameObjects.Graphics,
  shown: readonly ShownMottle[],
): void {
  fillMottles(graphics.clear(), shown);
}

/** `shown` into `graphics` over what it holds, each ring over the last. */
export function fillMottles(
  graphics: Phaser.GameObjects.Graphics,
  shown: readonly ShownMottle[],
): void {
  for (const { rings, tint, alpha } of shown) {
    graphics.fillStyle(tint, alpha);
    for (const ring of rings) {
      // A path rather than `fillShape`, whose Phaser vectors would keep this
      // module from loading outside the browser.
      graphics.beginPath();
      for (const { x, y } of ring) graphics.lineTo(x, y);
      graphics.closePath();
      graphics.fillPath();
    }
  }
}
