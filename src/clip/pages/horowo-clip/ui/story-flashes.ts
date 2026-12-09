import type { Ramped } from '@/kernel/shared/typings';

import { FILM_FPS } from '@/clip/shared/film';
import { type Pen, reseed, rng } from '@/clip/shared/ink';
import { sectionNamed } from '@/clip/shared/score';

import { STORY_PALETTE } from './palette-story';
import { STORY_FRAME } from './story-tv';

/** The channel ident's still, the «Г.Б.» biscuit the flashes draw, site-root. */
export const IDENT_STILL = '/music/assets/clip/ident.jpg';

// A flash's length in pictures, one to a film frame, as the tape's cuts step.
const STEPS = 8;
/** The biscuit's diameter across the story's frame. */
const SIZE = 960;
const LEFT = (STORY_FRAME.width - SIZE) / 2;
const TOP = (STORY_FRAME.height - SIZE) / 2;

/** The still's three colour channels apart, each over black, which `lighter` adds back up. */
type Channels = readonly [
  HTMLCanvasElement,
  HTMLCanvasElement,
  HTMLCanvasElement,
];

const SPLIT = new WeakMap<HTMLImageElement, Channels>();

function channelsOf(still: HTMLImageElement): Channels {
  const known = SPLIT.get(still);
  if (known) return known;
  const made = ([0, 1, 2] as const).map((keep) => {
    const canvas = still.ownerDocument.createElement('canvas');
    canvas.width = still.naturalWidth;
    canvas.height = still.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No 2D context for the ident’s channels');
    ctx.drawImage(still, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let n = 0; n < pixels.data.length; n += 4) {
      for (const channel of [0, 1, 2]) {
        if (channel !== keep) pixels.data[n + channel] = 0;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    return canvas;
  });
  const [red, green, blue] = made;
  if (!red || !green || !blue)
    throw new Error('The ident split into no channels');
  const channels = [red, green, blue] as const;
  SPLIT.set(still, channels);
  return channels;
}

/** How a flash draws the still at one step: red and blue pulled apart, bands torn, the green's weight. */
type Look = {
  split: number;
  tear: number;
  /** Green and blue's share, below 1 leaving the red to bleed. */
  cool?: number;
};

/**
 * The biscuit at the frame's middle, its channels laid over black by
 * `lighter`, each `split` from the next, in bands thrown up to `tear` sideways.
 */
function biscuit(
  pen: Pen,
  still: HTMLImageElement,
  look: Look,
  seed: number,
): void {
  const { ctx } = pen;
  const { split, tear, cool = 1 } = look;
  const channels = channelsOf(still);
  const units = still.naturalHeight / SIZE;
  const random = rng(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  let y = 0;
  while (y < SIZE) {
    // Whole units, meeting edge to edge: an overlap would be added up twice.
    const height = Math.min(SIZE - y, Math.round(18 + random() * 140));
    const slip = (random() * 2 - 1) ** 3 * tear;
    for (const [n, channel] of channels.entries()) {
      ctx.globalAlpha = n === 0 ? 1 : cool;
      ctx.drawImage(
        channel,
        0,
        y * units,
        still.naturalWidth,
        height * units,
        LEFT + slip + (n - 1) * split,
        TOP + y,
        SIZE,
        height,
      );
    }
    y += height;
  }
  ctx.restore();
}

/** Runs `draw` turned `angle` radians about the frame's middle. */
function turned(pen: Pen, angle: number, draw: () => void): void {
  const { ctx } = pen;
  ctx.save();
  ctx.translate(STORY_FRAME.width / 2, STORY_FRAME.height / 2);
  ctx.rotate(angle);
  ctx.translate(-STORY_FRAME.width / 2, -STORY_FRAME.height / 2);
  draw();
  ctx.restore();
}

/** The biscuit's edge burnt in from outside, flickering from step to step. */
function scorch(pen: Pen, step: number): void {
  const { ctx } = pen;
  const middle = [STORY_FRAME.width / 2, STORY_FRAME.height / 2] as const;
  const glow = ctx.createRadialGradient(
    ...middle,
    SIZE * 0.15,
    ...middle,
    SIZE * 0.56,
  );
  const depth = 0.75 + 0.25 * Math.sin(step * 2.3);
  const { char, charred } = STORY_PALETTE;
  glow.addColorStop(0, `rgba(${char}, 0)`);
  glow.addColorStop(0.5, `rgba(${char}, ${String(0.7 * depth)})`);
  glow.addColorStop(1, `rgba(${charred}, ${String(depth)})`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, STORY_FRAME.width, STORY_FRAME.height);
}

/** What a flash does to the still at `step` of its `STEPS`. */
const TREATMENTS = {
  tearing: (pen: Pen, still: HTMLImageElement, step: number) => {
    biscuit(pen, still, { split: 14, tear: 90 }, reseed(31, step));
  },
  turning: (pen: Pen, still: HTMLImageElement, step: number) => {
    turned(pen, (Math.PI / 2) * (step / (STEPS - 1)), () => {
      biscuit(pen, still, { split: 4, tear: 0 }, 0);
    });
  },
  burning: (pen: Pen, still: HTMLImageElement, step: number) => {
    biscuit(pen, still, { split: 2, tear: 12 }, reseed(47, step));
    scorch(pen, step);
  },
  bleeding: (pen: Pen, still: HTMLImageElement, step: number) => {
    biscuit(pen, still, { split: 24, tear: 120, cool: 0.5 }, reseed(53, step));
  },
} as const;

/** A flash of the ident: from a song time, what is done to the still. */
type Flash = Ramped & { treatment: keyof typeof TREATMENTS };

// The story's flashes, each over its whole frame for `STEPS`: on the kicks
// between the chant's «Хорошо»s, so the chant is not cut into.
const STORY_FLASHES: readonly Flash[] = [
  { from: 63.55, treatment: 'tearing' },
  { from: 65.34, treatment: 'turning' },
  { from: 67.65, treatment: 'burning' },
  { from: 69.44, treatment: 'bleeding' },
];

const { from: chorusFrom } = sectionNamed('chorus');
const lastFlash = Math.max(...STORY_FLASHES.map(({ from }) => from));

/**
 * The story's stretch of the song, in song time: from the chorus's first
 * downbeat, in the gap the «ш» of the «шо» before it leaves, a breath ahead
 * of «не», to the last flash's last frame.
 */
export const STORY_SPAN = {
  from: chorusFrom,
  to: lastFlash + STEPS / FILM_FPS,
};

const stepAt = (t: number, from: number): number =>
  Math.floor((t - from) * FILM_FPS + 1e-6);

/**
 * Where a flash is on, the channel's ident over the story's whole frame: its
 * biscuit, `still`, on black, torn, turned or burnt as that flash does it.
 */
export function storyFlash(pen: Pen, still: HTMLImageElement): void {
  const t = pen.playhead;
  const flash = STORY_FLASHES.find(({ from }) => {
    const step = stepAt(t, from);
    return step >= 0 && step < STEPS;
  });
  if (!flash) return;
  const { ctx } = pen;
  ctx.save();
  ctx.fillStyle = STORY_PALETTE.void;
  ctx.fillRect(0, 0, STORY_FRAME.width, STORY_FRAME.height);
  TREATMENTS[flash.treatment](pen, still, stepAt(t, flash.from));
  ctx.restore();
}
