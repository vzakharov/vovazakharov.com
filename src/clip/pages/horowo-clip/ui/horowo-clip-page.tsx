import { songAudio } from '@/clip/shared/score/index.server-only';

import { ClipStage } from './clip-stage';

/** The channel ident's still, the «Г.Б.» biscuit the story flashes, site-root. */
const IDENT_STILL = '/music/assets/clip/ident.jpg';

/** «Хорошо!», drawn in code and played against the song. */
export function HorowoClipPage() {
  return <ClipStage audio={songAudio()} ident={IDENT_STILL} />;
}
