import type { Happening, KindId, Standing } from '@/arcade/entities/game';

/** What a machine sounds like while somebody plays it. */
export type Voice = {
  /** Something happened to one of `kind`, now. */
  hear: (what: Happening, kind: KindId) => void;
  /** How the game stands: what the tune's pace and temper follow. Asked for every frame. */
  follow: (standing: Standing) => void;
  stop: () => void;
};

/** One machine's sound, made once and played as often as asked. */
export type Sound = {
  play: (context: BaseAudioContext, out: AudioNode) => Voice;
  /**
   * What the machine calls to whoever passes, from `seconds` of the shared
   * clock on, the same for everybody; the answer stops it.
   */
  call: (
    context: BaseAudioContext,
    out: AudioNode,
    seconds: number,
  ) => () => void;
};
