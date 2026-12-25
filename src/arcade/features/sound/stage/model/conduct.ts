import type { Hushing } from '@/kernel/shared/typings';

import type { Stepped } from '@/arcade/shared/steps';
import {
  BEAT,
  type Design,
  type Happening,
  type KindId,
  type Standing,
  TICKS,
  YOU,
} from '@/arcade/entities/game';

import type { Rig } from '../../rig';
import type { Score } from '../../score';
import type { Deck } from './deck';
import { conductEffects } from './effects';
import { type Following, type Music, musicOn } from './music';

/**
 * What a machine sounds like while somebody plays it. Stopped, it is silent at
 * once, unless something has happened since the last `follow`: the game has
 * then gone on elsewhere, as through a door, and that much is heard out.
 */
export type Voice = Hushing & {
  /** Something happened to one of `kind`; the weightiest of a frame are sounded at its `follow`. */
  hear: (what: Happening, kind: KindId) => void;
  /**
   * How the game stands, told every frame after its ticks: what the tune's
   * pace and temper follow. The tune plays only as long as this is called.
   */
  follow: (standing: Standing) => void;
};

/** Seconds the tune is silent when the player ends. */
const MOURNED = 1.15;

/** Seconds before the tune of a game that another led to: the other's last effect is heard out. */
const ENTERED = 0.45;

/** Milliseconds of a frame that go into a rig somebody waits for. */
const SPENT = 5;

/** The share of a round's time, or of its meter, below which it presses. */
const LOW = 0.3;

/** How little is left of what a round needs, from 0 for enough to 1 for nothing. */
function dangerOf({ time, meter, lives }: Standing): number {
  const short = (left: number | null): number =>
    left === null ? 0 : Math.max(0, 1 - left / LOW);
  return Math.max(short(time), short(meter), lives === 1 ? 0.3 : 0);
}

function followed(
  { leans, climbs }: Score,
  standing: Standing,
  isBeaten: boolean,
): Following {
  const { progress, nthRound, ticks } = standing;
  const danger = dangerOf(standing);
  return {
    stirred: Math.max(progress, danger, nthRound > 1 ? 0.2 : 0),
    haste: Math.min(1, leans * progress + (1 - leans / 2) * danger),
    keyLift: ((nthRound - 1) % 5) + Math.floor(climbs * progress),
    beat: isBeaten
      ? {
          next: (BEAT - (ticks % BEAT)) / TICKS,
          every: BEAT / TICKS,
        }
      : null,
  };
}

/** Whether a round that is lost is the last: one lost with lives to spare is begun again. */
const isLast = ({ lives }: Standing): boolean => lives <= 1;

const isLate = ({ time }: Standing): boolean => time !== null && time < LOW;

/** Begins the tune of a game first heard of as it is in `standing`: from the coin, from another game, or once more from behind a door. */
function open(music: Music, standing: Standing, { lives }: Design): void {
  const { ticks, nthRound, score, safe } = standing;
  if (ticks > TICKS / 2) {
    // Whoever has won in there comes out safe, and whoever has lost there ends out here.
    music.rest(safe ? ENTERED : MOURNED);
  } else if (nthRound === 1 && score === 0 && standing.lives === lives) {
    music.jingle(['coin', 'start'], { goesOn: true });
  } else music.jingle(['start'], { goesOn: true, after: ENTERED });
}

/** Has the tune go where the game has gone since `last`; `died` is whether the player has just ended. */
function turn(
  music: Music,
  standing: Standing,
  last: Standing,
  died: boolean,
): void {
  const { status, nthRound, ticks, scared } = standing;
  if (last.nthRound !== nthRound || ticks < last.ticks) {
    music.jingle(['start'], { goesOn: true });
  } else if (status !== last.status) {
    if (status === 'won') music.jingle(['won'], { goesOn: false });
    if (status === 'lost') {
      // The player's own end is heard out first; with a life left, no more is said.
      music.jingle(isLast(standing) ? ['lost'] : [], {
        goesOn: false,
        after: MOURNED,
      });
    }
  } else if (died) music.rest(MOURNED);
  else if (isLate(standing) && !isLate(last)) {
    music.jingle(['hurry'], { goesOn: true });
  }
  music.scare(scared && status === 'playing');
}

/** The sound of a machine that holds `design` on `deck`. */
function conduct(rig: Rig, deck: Deck, design: Design): Voice {
  const music = musicOn(rig, deck);
  const sound = conductEffects(rig, deck);
  /** What has happened since the last frame. */
  const heard = new Map<string, readonly [Happening, KindId]>();
  let last: Standing | null = null;

  return {
    hear: (what, kind) => {
      heard.set(`${what}/${String(kind)}`, [what, kind]);
    },
    follow: (standing) => {
      const isLost = standing.status === 'lost' && last?.status === 'playing';
      // However a round is lost, whoever played it falls, unless they already have.
      if (isLost && last?.lives !== 0)
        heard.set(`die/${String(YOU)}`, ['die', YOU]);
      const happened = [...heard.values()];
      const died = happened.some(([what]) => what === 'die');
      if (last === null) open(music, standing, design);
      else turn(music, standing, last, died);
      sound(happened, standing.progress);
      heard.clear();
      music.goOn(followed(rig.score, standing, design.laws.time === 'beat'));
      last = standing;
    },
    stop: () => {
      if (heard.size === 0) {
        deck.stop();
        return;
      }
      music.jingle([], { goesOn: false });
      deck.stop(sound([...heard.values()], last?.progress ?? 0));
    },
  };
}

/**
 * The voice on `deck` of a machine that holds `design`, whose rig may still be
 * in the `making`: what is left of it is made a little at every `follow`, and
 * nothing sounds before it is.
 */
export function awaited(
  making: Stepped<Rig>,
  deck: Deck,
  design: Design,
): Voice {
  /** Makes on until there is a voice, no more can be made, or it is `until`. */
  const madeOn = (until: number): Voice | null => {
    let step = making.next();
    while (step.done !== true) {
      if (step.value === 'waits' || performance.now() >= until) return null;
      step = making.next();
    }
    return conduct(step.value, deck, design);
  };
  let voice = madeOn(0);
  let first: Standing | null = null;
  let isStopped = false;

  return {
    hear: (what, kind) => {
      voice?.hear(what, kind);
    },
    follow: (standing) => {
      if (isStopped) return;
      if (voice === null) {
        first ??= standing;
        voice = madeOn(performance.now() + SPENT);
        // It begins as the game did, however far that has got by now.
        voice?.follow(first);
      }
      voice?.follow(standing);
    },
    stop: () => {
      if (isStopped) return;
      isStopped = true;
      (voice ?? deck).stop();
    },
  };
}
