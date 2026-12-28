import type { Pen } from '@/clip/shared/ink';
import { dotText } from '@/clip/shared/tape';

import { STORY_PALETTE } from './palette-story';
import { CAPTIONS_END } from './story-captions';
import { STORY_FRAME } from './story-tv';

// The channel's address in the tape's dot face, the test card's, set where the
// captions stood, and how long it takes to come up once they have gone.
const ADDRESS = 'T.ME/FKNBALL';
const DOT = 9;
const TOP = 1480;
const FADE = 0.4;

/** The channel's address under the set, once the chorus's words have gone. */
export function storyAddress(pen: Pen): void {
  const { ctx, playhead: t } = pen;
  if (t < CAPTIONS_END) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, (t - CAPTIONS_END) / FADE);
  dotText(pen, ADDRESS, [STORY_FRAME.width / 2, TOP], {
    dot: DOT,
    color: STORY_PALETTE.sung,
    align: 'center',
  });
  ctx.restore();
}
