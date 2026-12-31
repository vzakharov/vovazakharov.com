import {
  framesOf,
  TALK,
  type Talked,
  type Talking,
} from '@/cube/shared/backend-protocol';

/** Frames a page may be ahead of the world: what the network bunches up. */
const AHEAD_BY = 2 * TALK.frames;

/** A press of the key: when it went down by the world's clock, the frame its last sign began at, and the one its sound has come to. */
type Press = { openedAt: number; lastSign: number; sounded: number };

/**
 * One player's talk, passed on by `tell` as far as time allows for it: each
 * sign and sound after the last, and none from later than now. What goes back
 * is passed over. What runs ahead ends the press, and the next message begins
 * another: a press whose first message was held up on the way counts from too
 * late, and would run ahead to its end.
 */
export function talkOf(id: string, tell: (event: Talked) => void) {
  let press: Press | null = null;

  /** The frame `press` is in at `now`, and those it may be ahead by. */
  const latest = ({ openedAt }: Press, now: number): number =>
    Math.floor(((now - openedAt) * TALK.frames) / 1000) + AHEAD_BY;

  const hush = (at: number): void => {
    if (press === null) return;
    press = null;
    tell({ id, talk: 'hush', at });
  };
  const stop = (): void => {
    if (press !== null) hush(Math.max(0, press.lastSign));
  };

  return {
    /** Passes on what its page says of it at `now`. */
    say: (said: Talking, now: number): void => {
      if (said.talk === 'hush') {
        // However wrong its `at`, a press that ended is not to go on for others.
        if (press !== null)
          hush(Math.max(press.lastSign, Math.min(said.at, latest(press, now))));
        return;
      }
      const { signs, sound } = said;
      const first = Math.min(signs[0]?.at ?? Infinity, sound?.at ?? Infinity);
      if (first === Infinity) return;
      const begun = press ?? {
        openedAt: now - (first * 1000) / TALK.frames,
        lastSign: -1,
        sounded: 0,
      };
      let { lastSign, sounded } = begun;
      for (const { at } of signs) {
        if (at <= lastSign) return;
        lastSign = at;
      }
      if (sound !== undefined) {
        if (sound.at < sounded) return;
        sounded = sound.at + framesOf(sound);
      }
      if (Math.max(lastSign, sounded) > latest(begun, now)) {
        stop();
        return;
      }
      press = { ...begun, lastSign, sounded };
      tell({ id, ...said });
    },
    /** Ends a press its page is not to go on with. */
    stop,
    /** Forgets a press nobody is left to hear the end of. */
    drop: (): void => {
      press = null;
    },
  };
}
