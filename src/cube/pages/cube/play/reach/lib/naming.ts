import { pick } from '@/kernel/shared/lib/collections';
import type { Named } from '@/kernel/shared/typings';

import type { Keeping } from '@/cube/shared/keeping';

import type { Talker } from '../../../others';

/** Under what level a voice is too faint to be told of. */
const FAINT = 0.03;

/** How many times as loud as the one named somebody else is named in their place. */
const LOUDER = 1.5;

/** Seconds a name stays at least, so that it does not change under a finger on its way to the key. */
const STAYS = 1.5;

/** Seconds it stays once its player has let their own key go. */
const LINGERS = 2.5;

/** Seconds the page says what a press has done, which another press undoes. */
const NEWS = 5;

/** Seconds a name is up before it counts as read, and how many are read in full. */
const READ_IN = 2;
const IN_FULL = 3;

/** What a press turns on or off: the voice named, or all at once. */
export type Turned = 'named' | 'everybody';

/** One thing said of voices. */
type Word = {
  /**
   * That `whose` voice is heard, or is off and its talker looked at; or what a
   * press has just done: muted them, everybody, or had everybody back.
   */
  says: 'talks' | 'muted' | 'undo' | 'nobody' | 'everybody';
  whose: string | null;
};

/** Whether the words are short, for a player who has read the long ones. */
type Briefly = { isBrief: boolean };

/** What the page says of voices. */
export type VoiceTold = Word & Briefly;

/** When something came up. */
type Begun = { begun: number };

/** Whose voice a press would turn, and when they last talked. */
type Naming = Named & Begun & Briefly & { talked: number };

/** What a press has just done. */
type News = Begun & Word;

const loudestOf = (talkers: readonly Talker[]): Talker | undefined =>
  talkers.toSorted((a, b) => b.loudness - a.loudness)[0];

/**
 * Names one voice at a time of those a player hears: of whoever they look at,
 * or else the loudest, muted ones only as they are looked at. What a press
 * turns is `keeping`'s to remember.
 */
export function naming(keeping: Keeping) {
  let now = 0;
  let named: Naming | null = null;
  let news: News | null = null;
  let told: VoiceTold | null = null;
  let read = 0;

  const isAnybodyOn = (): boolean => keeping.isOn('voices') !== false;

  const nameNext = (next: Talker | undefined): void => {
    if (named !== null && now - named.begun >= READ_IN) read += 1;
    named =
      next === undefined
        ? null
        : {
            name: next.badge,
            begun: now,
            talked: now,
            isBrief: read >= IN_FULL,
          };
  };

  /** Whether `what` has been up for long enough: for less, once the player looks at somebody else. */
  const isStale = ({ whose, begun }: News, faced?: Talker): boolean => {
    const isElsewhere =
      whose !== null && faced !== undefined && faced.badge !== whose;
    return now - begun >= (isElsewhere ? STAYS : NEWS);
  };

  const follow = (talkers: readonly Talker[]): void => {
    const faced = talkers.find(({ isFaced }) => isFaced);
    const heard = talkers.filter(
      ({ badge, loudness }) => loudness >= FAINT && keeping.hears(badge),
    );
    const best = faced ?? loudestOf(heard);
    if (news !== null && isStale(news, faced)) {
      news = null;
      // Whoever was muted is named no more, but as they are looked at.
      if (named !== null && !keeping.hears(named.name)) nameNext(best);
    }
    if (named === null) {
      if (best !== undefined) nameNext(best);
      return;
    }
    const { name, begun } = named;
    const still = [best, ...heard].find((talker) => talker?.badge === name);
    if (still !== undefined) named = { ...named, talked: now };
    const { talked } = named;
    const isBetter =
      best !== undefined &&
      best.badge !== name &&
      (best === faced ||
        still === undefined ||
        best.loudness > LOUDER * still.loudness);
    if (isBetter ? now - begun >= STAYS : now - talked >= LINGERS)
      nameNext(best);
  };

  const saying = (): VoiceTold | null => {
    if (news !== null) {
      return { ...pick(news, 'says', 'whose'), isBrief: false };
    }
    if (named === null) return null;
    if (!isAnybodyOn()) return { says: 'nobody', whose: null, isBrief: false };
    const { name: whose, isBrief } = named;
    return { says: keeping.hears(whose) ? 'talks' : 'muted', whose, isBrief };
  };

  return {
    /** What to say with `talkers` about, `at` seconds into anything: the same object until it changes. */
    told: (talkers: readonly Talker[], at: number): VoiceTold | null => {
      now = at;
      follow(talkers);
      const next = saying();
      const isSame =
        next?.says === told?.says &&
        next?.whose === told?.whose &&
        next?.isBrief === told?.isBrief;
      if (!isSame) told = next;
      return told;
    },
    /** Turns the voice named off or on again, or all of them. */
    turn: (what: Turned): void => {
      if (what === 'everybody') {
        const isOn = !isAnybodyOn();
        keeping.set('voices', isOn);
        news = { says: isOn ? 'everybody' : 'nobody', whose: null, begun: now };
        return;
      }
      const whose = news?.whose ?? named?.name;
      if (whose === undefined || !isAnybodyOn()) return;
      const isOn = !keeping.hears(whose);
      keeping.hear(whose, isOn);
      news = isOn ? null : { says: 'undo', whose, begun: now };
    },
  };
}
