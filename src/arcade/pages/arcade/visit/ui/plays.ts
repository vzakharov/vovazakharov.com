import type { CanDispose } from '@/kernel/shared/typings';

import { shelf, shelved } from '@/arcade/features/shelf';
import {
  type Heard,
  type Keeper,
  type Passing,
  type Playing,
  type Turn,
  turnOf,
  type WithPlay,
} from '@/arcade/widgets/machine';

import type { Standing } from '../../row';
import type { SightStore } from '../model/sight';

/** What goes on at the machine somebody has taken: a play, and what is then asked about its score. */
type Taken<By, Goes> = { by: By; taken: Standing; passing: Goes };

type Yours = WithPlay & Taken<'you', Turn>;

type OnNow =
  | Yours
  | (Taken<'expert', Passing & CanDispose> & { play: Playing });

export type Player = OnNow['by'];

type PlaysIn = {
  sights: SightStore;
  /** Null where nobody keeps scores for others. */
  keeper: Keeper | null;
  /** Whether the machine at `nth` holds what somebody said rather than its own game. */
  isRewired: (nth: number) => boolean;
  /** Hears of a machine that nobody plays any more. */
  onLeft: (standing: Standing) => void;
};

/** What is played in the hall, one play at a time. */
export function playsIn({ sights, keeper, isRewired, onLeft }: PlaysIn) {
  let onNow: OnNow | null = null;

  /** Puts a play of whoever is here among those they keep a ticket of. */
  const shelve = ({ play, taken: { game, nth } }: Yours): void => {
    if (game === null) return;
    const {
      text,
      words: { title },
    } = game;
    const games = shelved(sights.now().games, {
      text,
      title,
      nth: isRewired(nth) ? null : nth,
      best: play.standing().score,
      isFeat: play.isFeat(),
    });
    shelf.keepGames(games);
    sights.tell({ games });
  };
  const shelveYours = (): void => {
    if (onNow?.by === 'you') shelve(onNow);
  };
  const leave = (): void => {
    if (onNow === null) return;
    onNow.passing.dispose();
    onLeft(onNow.taken);
    onNow = null;
    sights.tell({ playing: 'nobody' });
  };

  /** Leaves as soon as the machine has nothing to ask about the score, or at once if it is asking. */
  const walkAway = (): void => {
    if (onNow?.by !== 'you' || onNow.passing.getUp()) {
      leave();
      return;
    }
    // Off whatever they walked away by, for the button is the glass's now.
    onNow.taken.stand.focus();
  };

  /** What `by` begins at the machine `taken`; null where it cannot yet be played. */
  const begun = (by: Player, taken: Standing, heard: Heard): OnNow | null => {
    const { machine } = taken;
    const picture = machine?.held()?.picture;
    if (machine === null || picture === undefined) return null;
    if (by === 'expert') {
      const play = machine.demo(heard);
      return play && { by, play, taken, passing: play };
    }
    const play = machine.play(heard);
    if (play === null) return null;
    const passing = turnOf(
      { play, picture },
      { hear: shelveYours, offer: () => keeper?.offer(play) ?? null },
    );
    return { by, play, taken, passing };
  };

  return {
    by: (): Player | null => onNow?.by ?? null,
    /** Begins a play at the machine `standing`; where it cannot yet, there is none. */
    begin: (by: Player, standing: Standing, heard: Heard): void => {
      leave();
      onNow = begun(by, standing, heard);
      if (onNow === null) return;
      shelveYours();
      if (by === 'you') standing.stand.focus();
      sights.tell({ playing: by });
    },
    /** One frame of the play that is on, `held` on the panel. */
    goOn: (seconds: number, held: number): void => {
      if (onNow === null) return;
      const { by, play, taken, passing } = onNow;
      const wasFeat = play.isFeat();
      taken.stand.show((glass) => {
        passing.frame(seconds, held, glass);
        return true;
      });
      if (!wasFeat && play.isFeat()) shelveYours();
      if (by === 'you') keeper?.hear(play);
      if (passing.isOver()) leave();
    },
    shelve: shelveYours,
    leave,
    walkAway,
  };
}
