import type { Stamped } from '@/kernel/shared/typings';

import {
  type Location,
  type Presence,
  shownId,
  type Talked,
  type Talking,
} from '@/cube/shared/backend-protocol';

import { heardBy, type World } from './world';

/** The echo's presence id, which its name, its looks and its voice are rolled from; long enough for a first name and a surname. */
const ID = 'echoecho';

/** Milliseconds from the end of what is said to the beginning of the same said back. */
const WAITS = 800;

/** Somebody who stands still, and says back whatever this page's player says. */
type Echo = {
  /** Has it stand at `pose`, wherever it stood; answers with the name on its badge. */
  stand: (pose: Location) => string;
  goAway: () => void;
};

/** Something, and when, in milliseconds of the page's clock. */
type Heard<Said extends Talking> = Stamped & { talking: Said };

/** Whether `said` begins a press of the key. */
const isFirst = (said: Talking): boolean =>
  said.talk === 'signs' && said.sound?.at === 0;

/** Tells whoever follows `theirs` of `own` too. */
const alongside =
  <Hears>(theirs: (one: Hears) => () => void, own: Set<Hears>) =>
  (one: Hears): (() => void) => {
    const stops = [theirs(one), heardBy(own, one)];
    return () => {
      for (const stop of stops) stop();
    };
  };

/**
 * `world` with an echo in it: to the page a player like any other, whose voice
 * is turned on and off as theirs is, though the server never hears of it. What
 * it hears it hears with the sound, and so the player is told somebody does.
 */
export function withEcho(world: World): World & { echo: Echo } {
  const watchers = new Set<(presence: Presence) => void>();
  const listening = new Set<(talked: Talked) => void>();
  const listeners = new Set<() => void>();
  let standsAt: Location | null = null;
  /** The press of the player's under way. */
  let press: Array<Heard<Talking>> = [];
  /** What it is yet to say, in order. */
  let toSay: Array<Heard<Talked>> = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  const appear = (pose: Location | null): void => {
    for (const seen of watchers) seen({ id: ID, pose, badge: shownId(ID) });
  };
  const turnUp = (pose: Location | null): void => {
    standsAt = pose;
    for (const listener of listeners) listener();
  };

  const sayNext = (): void => {
    const [next] = toSay;
    timer =
      next &&
      setTimeout(() => {
        toSay.shift();
        for (const heard of listening) heard(next.talking);
        sayNext();
      }, next.at - performance.now());
  };

  /** Says `press` back at the pace it was said, after all it has yet to say. */
  const sayBack = (): void => {
    const [first] = press;
    if (first === undefined) return;
    const begins =
      Math.max(performance.now(), toSay.at(-1)?.at ?? 0) + WAITS - first.at;
    toSay.push(
      ...press.map(({ talking, at }) => ({
        talking: { id: ID, ...talking },
        at: begins + at,
      })),
    );
    press = [];
    if (timer === undefined) sayNext();
  };

  const hear = (said: Talking): void => {
    if (standsAt === null) return;
    // Where the microphone was taken away, the press before this has no end.
    if (isFirst(said)) press = [];
    press.push({ talking: said, at: performance.now() });
    if (said.talk === 'hush') sayBack();
  };

  const goAway = (): void => {
    if (standsAt === null) return;
    clearTimeout(timer);
    timer = undefined;
    press = [];
    toSay = [];
    appear(null);
    turnUp(null);
  };

  return {
    ...world,
    onPresence: alongside(world.onPresence, watchers),
    onTalked: alongside(world.onTalked, listening),
    onChange: alongside(world.onChange, listeners),
    hasHearers: () => standsAt !== null || world.hasHearers(),
    hear: (ids) => world.hear(ids.filter((id) => id !== ID)),
    talk: (said) => {
      hear(said);
      return world.talk(said);
    },
    move: (movement, onMet) => {
      const isOut = world.move(movement, onMet);
      // The page forgets whoever it is not told of again in the rooms it now watches.
      if (movement.watch !== undefined && standsAt !== null) appear(standsAt);
      return isOut;
    },
    echo: {
      stand: (pose) => {
        goAway();
        turnUp(pose);
        appear(pose);
        return shownId(ID);
      },
      goAway,
    },
  };
}
