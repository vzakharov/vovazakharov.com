import { songAudio } from '@/clip/shared/score/index.server-only';

import { ClipStage } from './clip-stage';
import { IDENT_STILL } from './story-flashes';

/** «Хорошо!», drawn in code and played against the song. */
export function HorowoClipPage() {
  return <ClipStage audio={songAudio()} ident={IDENT_STILL} />;
}
