import type { CanDispose } from '@/kernel/shared/typings';

import { shelf, shelved } from '@/arcade/features/shelf';
import {
  type Heard,
  type Keeper,
  type Passing,
  turnOf,
  type WithPlay,
} from '@/arcade/widgets/machine';

import type { Standing } from '../../row';
import type { SightStore } from '../model/sight';

export type Player = 'you' | 'expert';

/** Somebody's play at a machine, and what the machine then asks about its score. */
type OnNow = WithPlay & {
  by: Player;
  taken: Standing;
  passing: Passing & CanDispose;
};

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
  const shelve = ({ play, taken: { game, nth } }: OnNow): void => {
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

  return {
    by: (): Player | null => onNow?.by ?? null,
    /** Begins a play at the machine `standing`; where it cannot yet, there is none. */
    begin: (by: Player, standing: Standing, heard: Heard): void => {
      leave();
      const { machine, stand } = standing;
      const picture = machine?.held()?.picture;
      const play = machine?.[by === 'you' ? 'play' : 'demo'](heard) ?? null;
      if (play === null || picture === undefined) return;
      const passing =
        by === 'expert'
          ? play
          : turnOf(
              { play, picture, lingers: 0 },
              {
                hear: shelveYours,
                offer: () => keeper?.offer(play) ?? null,
              },
            );
      onNow = { play, by, taken: standing, passing };
      shelveYours();
      if (by === 'you') stand.focus();
      sights.tell({ playing: by });
    },
    /** One frame of the play that is on, `held` on the panel. */
    goOn: (seconds: number, held: number): void => {
      if (onNow === null) return;
      const { play, by, taken, passing } = onNow;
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
  };
}
