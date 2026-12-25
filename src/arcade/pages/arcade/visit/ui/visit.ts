import type { CanDispose } from '@/kernel/shared/typings';

import { PAD } from '@/arcade/entities/game';
import { shelf, shelved } from '@/arcade/features/shelf';
import { createMachines, type Play } from '@/arcade/widgets/machine';

import { handsOn, leaning, swipesOn } from '../../hands';
import { addressOf, FARTHEST, placeAt } from '../../language';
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
import type { Beside, SightStore } from '../model/sight';
import { rowOf, type Standing } from './row';
import { speakerFor } from './speaker';

/** What a visitor can do in the hall besides what their hands do on a panel. */
export type Visit = CanDispose & {
  /** `root` is the cabinet of the machine at `nth`; what comes back takes it away. */
  stood: (nth: number, root: HTMLElement) => () => void;
  goTo: (nth: number) => void;
  /** Off to the machine at `nth` for its own game, whatever it was made to hold since. */
  back: (nth: number) => void;
  /** Off to a machine far down the row that nobody chose. */
  goFar: () => void;
  play: () => void;
  /** Has the expert play the machine in front. */
  watch: () => void;
  /** Walks away from a play. */
  leave: () => void;
  /** Has the machine in front hold what `text` says; false where that is no game. */
  say: (text: string) => boolean;
  /** Gives the machine in front its own game back. */
  putBack: () => void;
  lay: (beside: Beside) => void;
  mute: (isMuted: boolean) => void;
};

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

type OnNow = { play: Play; by: 'you' | 'expert'; standing: Standing };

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
    bestOf: (text) =>
      sight().games.find((game) => game.text === text)?.best ?? null,
  });
  /** What somebody said to machines, by their numbers. */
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
      if (machine !== null && 'held' in machine) return machine;
      // The address said no game: the machine keeps its own.
      saidTo.delete(nth);
      if (nth === walk.front) tell({ trouble: machine, isRewired: false });
      return machines.at(slotAt(nth));
    },
    prefer: (nths) => {
      machines.prefer(nths.map((nth) => slotAt(nth)));
    },
    onFound: ({ nth }) => {
      if (nth === walk.front) tellFront();
    },
  });

  function tellFront(): void {
    const { front } = walk;
    const held = row.at(front)?.held ?? null;
    tell({ front, held, isRewired: saidTo.has(front) });
  }
  const write = (): void => {
    const { front } = walk;
    const text = saidTo.get(front);
    const own = `#${addressOf(text === undefined ? { nth: front } : { text })}`;
    if (location.hash !== own) history.replaceState(null, '', own);
    shelf.keepStood(front);
  };
  const quiet = (): void => {
    calling?.stop();
    calling = null;
  };
  const place = (): void => {
    const { position } = drag ?? walk;
    row.place(position);
    backdrop?.style.setProperty('--slid', (-(position % 1)).toFixed(4));
    const gone = Math.min(position, OUT_OF_SIGHT).toFixed(4);
    backdrop?.style.setProperty('--gone', gone);
    tell({ passing: Math.max(1, Math.round(position)), isDark: isDark(walk) });
  };

  const keep = ({ play, by, standing }: OnNow): void => {
    const { held, nth } = standing;
    if (by !== 'you' || held === null) return;
    const {
      text,
      words: { title },
    } = held;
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
    row.rewind(onNow.standing, Date.now());
    onNow = null;
    tell({ playing: 'nobody' });
  };
  const begin = (by: OnNow['by']): void => {
    const standing = row.at(walk.front);
    const isElsewhere = !isStanding(walk) || drag !== null;
    const machine = standing?.machine ?? null;
    if (standing === undefined || machine === null || isElsewhere) return;
    leave();
    quiet();
    const { stand } = standing;
    const play = machine[by === 'you' ? 'play' : 'demo'](speaker.heard());
    if (play === null) return;
    onNow = { play, by, standing };
    if (by === 'you') {
      keep(onNow);
      stand.focus();
    }
    tell({ playing: by });
  };
  const goTo = (nth: number): void => {
    const front = Math.min(FARTHEST, Math.max(1, Math.round(nth)));
    leave();
    quiet();
    drag = null;
    walk = calm.matches ? standingAt(front) : setOff(walk, front);
    tell({ trouble: null });
    tellFront();
    place();
  };
  const say = (text: string): boolean => {
    const machine = machines.saying(text);
    if (!('held' in machine)) {
      tell({ trouble: machine });
      return false;
    }
    leave();
    quiet();
    const { front } = walk;
    saidTo.set(front, machine.held()?.text ?? text);
    row.forget(front);
    tell({ trouble: null, isRewired: true });
    write();
    return true;
  };
  const putBack = (): void => {
    leave();
    quiet();
    saidTo.delete(walk.front);
    row.forget(walk.front);
    tell({ trouble: null, isRewired: false });
    write();
  };
  /** Comes in where the address says, or where they stood last. */
  const arrive = (): void => {
    const asked = placeAt(location.hash);
    const nth = asked !== null && 'nth' in asked ? asked.nth : null;
    walk = standingAt(nth ?? (asked === null ? shelf.stood() : walk.front));
    if (nth !== null) saidTo.delete(nth);
    if (asked !== null && 'text' in asked) saidTo.set(walk.front, asked.text);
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
    (row.at(walk.front)?.stand.root.offsetWidth ?? 1) * STEP;
  swipesOn(
    hall,
    {
      isFree: () => onNow === null && walk.run === null,
      onDrag: (across) => {
        quiet();
        const { position: from, front } = walk;
        const position = Math.max(0.6, from - across / apart());
        drag = { position, front, run: null };
        place();
      },
      onLetGo: (speed) => {
        if (drag === null) return;
        const { front } = walk;
        const gone = drag.position - front - (speed * CARRIES) / apart();
        walk = drag;
        const steps = Math.ceil(Math.abs(gone) - UNMEANT);
        goTo(front + Math.sign(gone) * Math.min(2, steps));
      },
      onTap: (x, target) => {
        const front = Math.round(walk.position + x / apart());
        if (front !== walk.front) goTo(front);
        else if (target.closest('[data-part="glass"]') !== null) begin('you');
      },
    },
    signal,
  );

  /** What the hands do while nobody plays. */
  const roam = (now: number): void => {
    const keys = hands.keys();
    const way = leaning(keys)[0];
    if (way === 0) return;
    const isFresh = leaning(wasKeys)[0] !== way;
    const isHeldOn =
      now - walkedAt > WALKS_ON &&
      Math.abs(walk.front - walk.position) < NEARLY;
    if (!isFresh && !isHeldOn) return;
    walkedAt = now;
    goTo(walk.front + way);
  };
  /** One frame of the play that is on. */
  const goOn = (now: OnNow, seconds: number, held: number): void => {
    const { play, by, standing } = now;
    const wasFeat = play.isFeat();
    standing.stand.show((glass) => {
      play.frame(seconds, held, glass);
    });
    if (!wasFeat && play.isFeat()) keep(now);
    if (play.isOver()) leave();
    else if (by === 'expert' && (held & ~was & PAD.button) !== 0) begin('you');
  };
  const callOut = (standing: Standing | undefined): void => {
    const heard = speaker.heard();
    const isCalling = calling !== null && calling.standing === standing;
    if (standing === undefined || heard === null || isCalling) return;
    if (standing.held === null) return;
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
    const held = hands.held();
    const isStill = drag === null && isStanding(walk);
    if (!isStill && drag === null) {
      walk = walked(walk, seconds);
      place();
      if (isStanding(walk)) write();
    }
    const standing = row.at(walk.front);
    if (held !== was) standing?.stand.press(held);
    if (onNow === null) {
      if ((held & ~was & PAD.button) === 0) {
        roam(time);
      } else {
        begin('you');
      }
    }
    if (isStill) {
      row.seek(walk.front);
      if (onNow === null) callOut(standing);
    }
    if (onNow !== null) goOn(onNow, seconds, held);
    const { front } = walk;
    row.show({ front, now, gone, isBusy: onNow !== null, isStill });
    if (time - fittedAt > FITS_EACH) {
      fittedAt = time;
      standing?.stand.fit();
    }
    [was, wasKeys] = [held, hands.keys()];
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
    leave,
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
