import { sectionNamed } from '@/clip/shared/score';

/**
 * The contract between the clip's page and `pnpm film:clip`: opened with
 * `?film`, the page draws no controls and plays no sound, and installs this
 * hook on `window` for the script to draw each frame at its exact time.
 */
export const FILM_QUERY = 'film';

export const FILM_HOOK = '__horowoClip';

/** The film's frames a second, which the page's frame-stepped drawing keeps to. */
export const FILM_FPS = 30;

export type ClipFilmHook = {
  /** Resolves once the stage is sized and its fonts are loaded. */
  ready: () => Promise<boolean>;
  /** Draws the clip at `t` seconds, synchronously. */
  draw: (t: number) => boolean;
  /**
   * The film's own sound under the song — the pre-roll's, from the film's
   * first frame — rendered offline, as a base64 WAV file.
   */
  sound: () => Promise<string>;
};

/** `?t=` on the page: a still at that time, with no sound. */
export const STILL_QUERY = 't';

/** `?story` on the page: the vertical cut for a story, in any mode. */
export const STORY_QUERY = 'story';

const { from: chorusFrom } = sectionNamed('chorus');

/**
 * The story's stretch of the song, in song time: from the chorus's first
 * downbeat — in the gap the «ш» of the «шо» before it leaves, a breath ahead
 * of «не», whose soft «н» a cut on it would swallow — to the end of the
 * ident's fourth flash, eight frames from the chant's fourth «хорошо»
 * (`STORY_FLASHES` in the clip's page).
 */
export const STORY_SPAN = {
  from: chorusFrom,
  to: 69.44 + 8 / FILM_FPS,
} as const;
