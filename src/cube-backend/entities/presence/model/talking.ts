import {
  TALK,
  type Talked,
  type Talking,
} from '@/cube/shared/backend-protocol';

/** Frames a page may be ahead of the world: what the network bunches up. */
const AHEAD_BY = 2 * TALK.frames;

/** A press of the key: when it went down by the world's clock, and the frame its last sign began at. */
type Press = { openedAt: number; lastSign: number };

/**
 * One player's talk, passed on by `tell` as far as time allows for it: each
 * sign after the last, and none from later than now. What is not so is passed
 * over; and as a press runs ahead for good where its beginning was held up on
 * the way, it ends there, what follows being another.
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
    if (press !== null) hush(press.lastSign);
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
      const { signs } = said;
      const [first] = signs;
      if (first === undefined) return;
      const begun = press ?? {
        openedAt: now - (first.at * 1000) / TALK.frames,
        lastSign: -1,
      };
      let { lastSign } = begun;
      for (const { at } of signs) {
        if (at <= lastSign) return;
        if (at > latest(begun, now)) {
          stop();
          return;
        }
        lastSign = at;
      }
      press = { ...begun, lastSign };
      tell({ id, talk: 'signs', signs });
    },
    /** Ends a press its page is not to go on with. */
    stop,
    /** Forgets a press nobody is left to hear the end of. */
    drop: (): void => {
      press = null;
    },
  };
}
