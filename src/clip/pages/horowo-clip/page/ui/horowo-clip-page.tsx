import { songAudio } from '@/clip/shared/score/index.server-only';

import { IDENT_STILL } from '../../story';
import { ClipStage } from './clip-stage';

/** «Хорошо!», drawn in code and played against the song. */
export function HorowoClipPage() {
  return <ClipStage audio={songAudio()} ident={IDENT_STILL} />;
}
