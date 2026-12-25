import { PAD } from '@/arcade/entities/game';
import { bestIn, shelf, shelved } from '@/arcade/features/shelf';
import {
  createMachines,
  type Playing,
  type Trouble,
} from '@/arcade/widgets/machine';

import { handsOn, leaning, swipesOn } from '../../hands';
import { addressOf, FARTHEST, placeAt } from '../../language';
import { rowOf, type Standing } from '../../row';
import { slotAt } from '../lib/slot';
import {
  isDark,
  isStanding,
  setOff,
  standingAt,
  STEP,
  type Walk,
  walked,
} from '../lib/walk';
import type { SightStore } from '../model/sight';
import type { Visit } from '../model/visit';
import { isAnewFor } from './anew';
import { speakerFor } from './speaker';

/** How many machines down the row the doorway is out of sight. */
const OUT_OF_SIGHT = 4;

/** The nearest and the farthest that far down the row is. */
const FAR = [100, 999_999] as const;

/** The most seconds one frame makes up for. */
const LONGEST_FRAME = 0.1;

/** Milliseconds a key is held before it walks on, and how near the next machine is by then. */
const WALKS_ON = 260;
const NEARLY = 0.3;

/** Milliseconds between two looks at how large the glass in front is seen. */
const FITS_EACH = 400;

/** The seconds a swipe is taken to go on for once it is let go. */
const CARRIES = 0.18;

/** The share of a step a swipe may go and still come back. */
const UNMEANT = 0.2;

type OnNow = { play: Playing; by: 'you' | 'expert'; taken: Standing };

const thrown = (): number => {
  const [least, most] = FAR;
  const [dice = 0] = crypto.getRandomValues(new Uint32Array(1));
  return least + (dice % (most - least + 1));
};

/** Somebody comes into `hall`, and it goes on from there until they are gone. */
export function visitTo(hall: HTMLElement, sights: SightStore): Visit {
  const { tell, now: sight } = sights;
  const listening = new AbortController();
  const { signal } = listening;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const backdrop = hall.querySelector<HTMLElement>('[data-slides]');
  const speaker = speakerFor(shelf.isMuted());
  const machines = createMachines({
    bestOf: (text) => bestIn(sight().games, text),
  });
  /** What somebody said to machines, by their numbers: sentences that make games. */
  const saidTo = new Map<number, string>();
  let walk: Walk = standingAt(1);
  let drag: Walk | null = null;
  let onNow: OnNow | null = null;
  let calling: { standing: Standing; stop: () => void } | null = null;
  let [was, wasKeys, walkedAt, fittedAt] = [0, 0, 0, 0];

  const row = rowOf({
    machineAt: (nth) => {
      const text = saidTo.get(nth);
      const machine = text === undefined ? null : machines.saying(text);
      return machine !== null && 'held' in machine
        ? machine
        : machines.at(slotAt(nth));
    },
    lookFor: (nths) => {
      const own = nths.filter((nth) => nth <= FARTHEST && !saidTo.has(nth));
      machines.seek(own.map((nth) => slotAt(nth)));
    },
    onFound: ({ nth }) => {
      if (nth === walk.standsAt) tellFront();
    },
  });

  function tellFront(): void {
    const { standsAt } = walk;
    const game = row.at(standsAt)?.game ?? null;
    tell({ standsAt, game, isRewired: saidTo.has(standsAt) });
  }
  const write = (): void => {
    // What could not be read stays in the address, for a newer page to read.
    if (sight().unread !== null) return;
    const { standsAt } = walk;
    const text = saidTo.get(standsAt);
    const own = `#${addressOf(text === undefined ? { nth: standsAt } : { text })}`;
    if (location.hash !== own) history.replaceState(null, '', own);
    shelf.keepStood(standsAt);
  };
  const quiet = (): void => {
    calling?.stop();
    calling = null;
  };
  const place = (): void => {
    const { position } = drag ?? walk;
    row.place(position);
    // The wall and the floor repeat with every machine, and reach half a step past what is seen.
    const slid = Math.round(position) - position;
    backdrop?.style.setProperty('--slid', slid.toFixed(4));
    const gone = Math.min(position, OUT_OF_SIGHT).toFixed(4);
    backdrop?.style.setProperty('--gone', gone);
    tell({ nearest: Math.max(1, Math.round(position)), isDark: isDark(walk) });
  };

  const keep = ({ play, by, taken }: OnNow): void => {
    const { game, nth } = taken;
    if (by !== 'you' || game === null) return;
    const {
      text,
      words: { title },
    } = game;
    const games = shelved(sight().games, {
      text,
      title,
      nth: saidTo.has(nth) ? null : nth,
      best: play.standing().score,
      isFeat: play.isFeat(),
    });
    shelf.keepGames(games);
    tell({ games });
  };
  const leave = (): void => {
    if (onNow === null) return;
    keep(onNow);
    onNow.play.dispose();
    row.rewind(onNow.taken);
    onNow = null;
    tell({ playing: 'nobody' });
  };
  const begin = (by: OnNow['by']): void => {
    const standing = row.at(walk.standsAt);
    const isElsewhere = !isStanding(walk) || drag !== null;
    const machine = standing?.machine ?? null;
    if (standing === undefined || machine === null || isElsewhere) return;
    leave();
    quiet();
    if (by === 'you') tell({ unread: null });
    const { stand } = standing;
    const play = machine[by === 'you' ? 'play' : 'demo'](speaker.heard());
    if (play === null) return;
    onNow = { play, by, taken: standing };
    if (by === 'you') {
      keep(onNow);
      stand.focus();
    }
    tell({ playing: by });
  };
  const goTo = (nth: number): void => {
    const standsAt = Math.min(FARTHEST, Math.max(1, Math.round(nth)));
    leave();
    quiet();
    drag = null;
    if (standsAt !== walk.standsAt) tell({ unread: null });
    walk = calm.matches ? standingAt(standsAt) : setOff(walk, standsAt);
    tell({ trouble: null });
    tellFront();
    place();
    if (isStanding(walk)) write();
  };
  /** Has the machine in front hold what `text` says, or tells why that is no game. */
  const hold = (text: string): Trouble | null => {
    const machine = machines.saying(text);
    if (!('held' in machine)) return machine;
    leave();
    quiet();
    const { standsAt } = walk;
    saidTo.set(standsAt, machine.held()?.text ?? text);
    row.forget(standsAt);
    return null;
  };
  /** Has the machine in front hold its own game. */
  const clear = (): void => {
    leave();
    quiet();
    saidTo.delete(walk.standsAt);
    row.forget(walk.standsAt);
  };
  const say = (text: string): boolean => {
    const trouble = hold(text);
    tell({ trouble });
    if (trouble !== null) return false;
    tell({ unread: null, isRewired: true });
    write();
    return true;
  };
  const putBack = (): void => {
    clear();
    tell({ trouble: null, unread: null, isRewired: false });
    write();
  };
  /** Comes in where the address says, or where they stood last. */
  const arrive = (): void => {
    const asked = placeAt(location.hash);
    const nth = asked !== null && 'nth' in asked ? asked.nth : null;
    leave();
    drag = null;
    walk = standingAt(nth ?? (asked === null ? shelf.stood() : walk.standsAt));
    clear();
    const why = asked !== null && 'text' in asked ? hold(asked.text) : null;
    const isAnew = isAnewFor(location.hash);
    tell({ trouble: null, unread: why && { why, isAnew } });
    place();
    tellFront();
  };

  const hands = handsOn(hall, {
    isPlaying: () => onNow?.by === 'you',
    onEscape: () => {
      if (onNow === null) tell({ beside: 'nothing' });
      else leave();
    },
  });
  /** How many pixels the machines stand apart. */
  const apart = (): number =>
    (row.at(walk.standsAt)?.stand.root.offsetWidth ?? 1) * STEP;
  swipesOn(
    hall,
    {
      isFree: () => onNow === null && walk.run === null,
      onDrag: (across) => {
        quiet();
        const { position: from, standsAt } = walk;
        const position = Math.max(0.6, from - across / apart());
        drag = { position, standsAt, run: null };
        place();
      },
      onLetGo: (speed) => {
        if (drag === null) return;
        const { standsAt } = walk;
        const gone = drag.position - standsAt - (speed * CARRIES) / apart();
        walk = drag;
        const steps = Math.ceil(Math.abs(gone) - UNMEANT);
        goTo(standsAt + Math.sign(gone) * Math.min(2, steps));
      },
      onTap: (x, target) => {
        const standsAt = Math.round(walk.position + x / apart());
        if (standsAt !== walk.standsAt) goTo(standsAt);
        else if (target.closest('[data-part="glass"]') !== null) begin('you');
      },
    },
    signal,
  );

  /** What the hands do while nobody plays. */
  const roam = (now: number, keys: number): void => {
    const way = leaning(keys)[0];
    if (way === 0) return;
    const isFresh = leaning(wasKeys)[0] !== way;
    const isHeldOn =
      now - walkedAt > WALKS_ON &&
      Math.abs(walk.standsAt - walk.position) < NEARLY;
    if (!isFresh && !isHeldOn) return;
    walkedAt = now;
    goTo(walk.standsAt + way);
  };
  /** One frame of the play that is on. */
  const goOn = (now: OnNow, seconds: number, held: number): void => {
    const { play, by, taken } = now;
    const wasFeat = play.isFeat();
    taken.stand.show((glass) => {
      play.frame(seconds, held, glass);
      return true;
    });
    if (!wasFeat && play.isFeat()) keep(now);
    if (play.isOver()) leave();
    else if (by === 'expert' && (held & ~was & PAD.button) !== 0) begin('you');
  };
  const callOut = (standing: Standing | undefined): void => {
    const heard = speaker.heard();
    const isCalling = calling !== null && calling.standing === standing;
    if (standing === undefined || heard === null || isCalling) return;
    if (standing.game === null) return;
    quiet();
    const stop = standing.machine?.call(heard, Date.now());
    if (stop !== undefined) calling = { standing, stop };
  };

  let last = performance.now();
  let next = 0;
  const frame = (time: number): void => {
    next = requestAnimationFrame(frame);
    const gone = Math.max(0, time - last);
    last = time;
    const now = Date.now();
    const seconds = Math.min(LONGEST_FRAME, gone / 1000);
    const { all: held, keys } = hands.look();
    const isStill = drag === null && isStanding(walk);
    if (!isStill && drag === null) {
      walk = walked(walk, seconds);
      place();
      if (isStanding(walk)) write();
    }
    const standing = row.at(walk.standsAt);
    if (held !== was) standing?.stand.press(held);
    if (onNow === null) {
      if ((held & ~was & PAD.button) === 0) {
        roam(time, keys);
      } else {
        begin('you');
      }
    }
    if (isStill) {
      row.seek(walk.standsAt);
      if (onNow === null) callOut(standing);
    }
    if (onNow !== null) goOn(onNow, seconds, held);
    const { standsAt } = walk;
    row.show({
      standsAt,
      clockNow: now,
      sinceLast: gone,
      isInPlay: onNow !== null,
      isStill,
    });
    // Measured while the row moves, a cabinet has the browser lay out the whole page anew.
    if (isStill && time - fittedAt > FITS_EACH) {
      fittedAt = time;
      standing?.stand.fit();
    }
    [was, wasKeys] = [held, keys];
  };

  tell({ games: shelf.games(), isMuted: shelf.isMuted() });
  arrive();
  globalThis.addEventListener('hashchange', arrive, { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden && onNow !== null) keep(onNow);
    },
    { signal },
  );
  next = requestAnimationFrame(frame);

  return {
    stood: (nth, root) => {
      const gone = row.stood(nth, root);
      row.place((drag ?? walk).position);
      return gone;
    },
    goTo,
    back: (nth) => {
      saidTo.delete(nth);
      row.forget(nth);
      goTo(nth);
    },
    goFar: () => {
      goTo(thrown());
    },
    play: () => {
      if (onNow?.by !== 'you') begin('you');
    },
    watch: () => {
      begin('expert');
    },
    walkAway: leave,
    say,
    putBack,
    lay: (beside) => {
      if (onNow?.by === 'you') return;
      tell({ beside, trouble: null });
    },
    mute: (isMuted) => {
      speaker.mute(isMuted);
      shelf.keepMuted(isMuted);
      tell({ isMuted });
    },
    dispose: () => {
      cancelAnimationFrame(next);
      leave();
      quiet();
      listening.abort();
      hands.dispose();
      speaker.dispose();
      machines.dispose();
    },
  };
}
