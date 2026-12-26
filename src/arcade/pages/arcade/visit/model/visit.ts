import type { CanDispose } from '@/kernel/shared/typings';

import type { CanStand, Placed } from '../../row';
import type { Beside, Sight } from './sight';

/** What sounds until it is put away, and can be hushed. */
export type CanMute = CanDispose & { mute: (isMuted: boolean) => void };

/** What a visitor can do in the hall besides what their hands do on a panel. */
export type Visit = CanMute &
  CanStand & {
    goTo: (nth: number) => void;
    /** Off to the machine at `nth` for its own game, whatever it was made to hold since. */
    back: (nth: number) => void;
    /** Off to a machine far down the row that nobody chose. */
    goFar: () => void;
    play: () => void;
    /** Has the expert play the machine in front. */
    watch: () => void;
    walkAway: () => void;
    /** Has the machine in front hold what `text` says; false where that is no game. */
    say: (text: string) => boolean;
    /** Gives the machine in front its own game back. */
    putBack: () => void;
    lay: (beside: Beside) => void;
  };

/** Null until the page is awake. */
export type WithVisit = { visit: Visit | null };

/** A visit, and which machine it has come to. */
export type Visiting = Placed & WithVisit;

/** A visit, and what is to be seen of it. */
export type Visited = WithVisit & { seen: Sight };
