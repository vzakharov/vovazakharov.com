import type { Ranged, Sized } from '@/kernel/shared/typings';

import { STORY_SPAN } from '@/clip/shared/film';
import { INK_PALETTE, penAt, STAGE } from '@/clip/shared/ink';
import { FILM_END, PREROLL } from '@/clip/shared/score';
import { SCREEN } from '@/clip/shared/tape';
import { frame } from '@/clip/shared/timeline';

import { readsStory } from '../lib/stage-fit';
import { SHOTS } from './shots';
import { STORY_CHORUS } from './shots-chorus';
import { storyAddress } from './story-address';
import { storyCaptions } from './story-captions';
import { storyFlash } from './story-flashes';
import { STORY_FRAME, STORY_SCREEN, storyTv } from './story-tv';

/**
 * One way of putting the clip on a canvas: the frame it is drawn in, the song
 * times it runs between, and how to paint it at a song time, in that frame's
 * own units.
 */
export type Cut = {
  frame: Sized;
  span: Ranged;
  paint: (ctx: CanvasRenderingContext2D, t: number) => void;
};

/** The film: the stage, edge to edge. */
const FILM_CUT: Cut = {
  frame: STAGE,
  span: { from: -PREROLL, to: FILM_END },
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
 * phone's frame, the words sung under it, the channel's address after, and
 * the channel's ident, `ident`, flashing over the whole frame.
 */
const storyCut = (ident: HTMLImageElement): Cut => ({
  frame: STORY_FRAME,
  span: STORY_SPAN,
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
    storyAddress(pen);
    storyFlash(pen, ident);
  },
});

/** The image at `url`, decoded and ready to draw. */
async function decoded(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** The cut a page address asks for: `?story`, its ident's still loaded from `ident`, or the film. */
export async function cutFor(search: string, ident: string): Promise<Cut> {
  return readsStory(search) ? storyCut(await decoded(ident)) : FILM_CUT;
}
