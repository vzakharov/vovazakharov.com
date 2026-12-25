import type { Hushing } from '@/kernel/shared/typings';

import {
  type Happening,
  type KindId,
  type Standing,
  TICKS,
  YOU,
} from '@/arcade/entities/game';

import { BEAT_TICKS, type Rig } from '../../rig';
import type { Score } from '../../score';
import type { Deck } from './deck';
import { conductEffects } from './effects';
import { type Following, type Music, musicOn } from './music';

/** What a machine sounds like while somebody plays it. */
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
  const { progress, round, tick } = standing;
  const danger = dangerOf(standing);
  return {
    stirred: Math.max(progress, danger, round > 1 ? 0.2 : 0),
    haste: Math.min(1, leans * progress + (1 - leans / 2) * danger),
    keyLift: ((round - 1) % 5) + Math.floor(climbs * progress),
    beat: isBeaten
      ? {
          next: (BEAT_TICKS - (tick % BEAT_TICKS)) / TICKS,
          every: BEAT_TICKS / TICKS,
        }
      : null,
  };
}

/** Whether a round that is lost is the last: one lost with lives to spare is begun again. */
const isLast = ({ lives }: Standing): boolean => lives <= 1;

const isLate = ({ time }: Standing): boolean => time !== null && time < LOW;

/** Has the tune go where the game has gone since `last`; `died` is whether the player has just ended. */
function turn(
  music: Music,
  standing: Standing,
  last: Standing,
  died: boolean,
): void {
  const { status, round, tick, scared } = standing;
  if (last.round !== round || tick < last.tick) {
    music.jingle(['start'], { goesOn: true });
  } else if (status !== last.status) {
    if (status === 'won') music.jingle(['won'], { goesOn: false });
    if (status === 'lost') {
      // The player's own end is heard out first; with a life left, no more is said.
      music.jingle(isLast(standing) ? ['lost'] : [], {
        goesOn: false,
        after: died ? MOURNED : 0.1,
      });
    }
  } else if (died) music.rest(MOURNED);
  else if (isLate(standing) && !isLate(last)) {
    music.jingle(['hurry'], { goesOn: true });
  }
  music.scare(scared && status === 'playing');
}

/** A machine's sound on `deck`, from the coin on; `isBeaten` where its game goes in beats. */
export function conduct(rig: Rig, deck: Deck, isBeaten: boolean): Voice {
  const music = musicOn(rig, deck);
  const sound = conductEffects(rig, deck);
  /** What has happened since the last frame. */
  const heard = new Map<string, readonly [Happening, KindId]>();
  let last: Standing | null = null;
  let isStopped = false;
  music.jingle(['coin', 'start'], { goesOn: true });

  return {
    hear: (what, kind) => {
      heard.set(`${what}/${String(kind)}`, [what, kind]);
    },
    follow: (standing) => {
      if (isStopped) return;
      const isLost = standing.status === 'lost' && last?.status === 'playing';
      // However a round is lost, whoever played it falls.
      if (isLost) heard.set(`die/${String(YOU)}`, ['die', YOU]);
      const happened = [...heard.values()];
      const died = happened.some(([what]) => what === 'die');
      if (last !== null) turn(music, standing, last, died);
      sound(happened, standing.progress);
      heard.clear();
      music.goOn(followed(rig.score, standing, isBeaten));
      last = standing;
    },
    stop: () => {
      isStopped = true;
      deck.stop();
    },
  };
}
