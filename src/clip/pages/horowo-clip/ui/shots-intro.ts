import { LYRIC_LINES } from '@/clip/shared/score';
import type { Shot } from '@/clip/shared/timeline';
import { closeUp } from '@/clip/widgets/close-up';

import { sectionNamed } from './stand-in';

const intro = sectionNamed('intro');
const { to: bandEntry } = intro;

// «Как, сука, хорошо»: the face startles on «Как», and the camera falls into
// the mouth from the end of «хорошо» to the band's entry.
const SHOUT = 16.12;
const FALL_FROM = 17.88;

/**
 * The intro: black from the song's first hit until its first sung word, then
 * the singer's face, emblems landing on each bar's hit.
 */
export const INTRO_SHOTS: readonly Shot[] = [
  {
    from: LYRIC_LINES[0]?.from ?? intro.from,
    to: bandEntry,
    draw: closeUp({
      shout: SHOUT,
      fall: { from: FALL_FROM, to: bandEntry },
    }),
  },
];
