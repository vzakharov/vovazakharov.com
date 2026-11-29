import type { Sized } from '@/kernel/shared/typings';

import { INK_PALETTE, penAt, STAGE } from '@/clip/shared/ink';
import { SCREEN } from '@/clip/shared/tape';
import { frame } from '@/clip/shared/timeline';

import { readsStory } from '../lib/stage-fit';
import { SHOTS } from './shots';
import { STORY_CHORUS } from './shots-chorus';
import { storyCaptions } from './story-captions';
import { STORY_FRAME, STORY_SCREEN, storyTv } from './story-tv';

/**
 * One way of putting the clip on a canvas: the frame it is drawn in, and how
 * to paint it at a song time, in that frame's own units.
 */
export type Cut = {
  frame: Sized;
  paint: (ctx: CanvasRenderingContext2D, t: number) => void;
};

/** The film: the stage, edge to edge. */
const FILM_CUT: Cut = {
  frame: STAGE,
  paint: (ctx, t) => {
    ctx.beginPath();
    ctx.rect(0, 0, STAGE.width, STAGE.height);
    ctx.clip();
    frame(penAt(ctx, t), SHOTS);
  },
};

// The story's shots: the film's, its own chorus cut in over the film's.
const STORY_SHOTS = [...SHOTS, ...STORY_CHORUS];

/** How far the stage is scaled into the set's screen, which shows its 4:3 middle. */
const INTO_SCREEN = STORY_SCREEN.width / SCREEN.width;

/**
 * The story: the film's 4:3 tape picture on an old set standing upright in a
 * phone's frame, the words sung under it.
 */
const STORY_CUT: Cut = {
  frame: STORY_FRAME,
  paint: (ctx, t) => {
    const pen = penAt(ctx, t);
    storyTv(pen);
    ctx.save();
    ctx.beginPath();
    ctx.rect(
      STORY_SCREEN.x,
      STORY_SCREEN.y,
      STORY_SCREEN.width,
      STORY_SCREEN.height,
    );
    ctx.clip();
    ctx.fillStyle = INK_PALETTE.ink;
    ctx.fill();
    ctx.translate(STORY_SCREEN.x, STORY_SCREEN.y);
    ctx.scale(INTO_SCREEN, INTO_SCREEN);
    ctx.translate(-(STAGE.width - SCREEN.width) / 2, 0);
    frame(pen, STORY_SHOTS);
    ctx.restore();
    storyCaptions(pen);
  },
};

/** The cut a page address asks for: `?story`, or the film. */
export const cutFor = (search: string): Cut =>
  readsStory(search) ? STORY_CUT : FILM_CUT;
