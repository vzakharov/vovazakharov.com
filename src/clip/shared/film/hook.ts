/**
 * The contract between the clip's page and `pnpm film:clip`: opened with
 * `?film`, the page draws no controls and plays no sound, and installs this
 * hook on `window` for the script to draw each frame at its exact time.
 */
export const FILM_QUERY = 'film';

export const FILM_HOOK = '__horowoClip';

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

/**
 * The story's stretch of the song, in song time: from the chorus's «не» —
 * past the «шо» before it, which runs into it — to the chant closing «Не
 * сдохнуть бы, как хорошо», short of the next one.
 */
export const STORY_SPAN = { from: 43.66, to: 73 } as const;
