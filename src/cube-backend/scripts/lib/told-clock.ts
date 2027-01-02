import { SOCKET_LIMITS } from '@/cube/shared/backend-protocol';

import { readAt, type RehearsalClock } from './rehearsal-clock';

/** What a timer calls, when by the clock, and whether it is how long somebody may be silent. */
type Due = { call: () => void; due: number; isPatience: boolean };
/** One that waits, and the machine's timer that stands in for it. */
type Timer = Due & { armed: ReturnType<typeof setTimeout> };

/**
 * A clock that goes as it is told, and the timers that wait by it: a socket is
 * given as long to speak as its page takes. It stands in for the machine's, so
 * it is made before anything is put in their place.
 */
export function toldClock() {
  const realNow = Date.now.bind(Date);
  const [arm, disarm] = [
    globalThis.setTimeout.bind(globalThis),
    globalThis.clearTimeout.bind(globalThis),
  ];
  let clock: RehearsalClock = { real: 0, world: 0, rate: 1 };
  const timers = new Map<number, Timer>();
  let timed = 0;

  const now = (): number => readAt(clock, realNow());

  /** The machine's instant at which the clock reads `at`; one that stands still never comes to it. */
  const realAt = (at: number): number =>
    clock.rate === 0
      ? realNow() + 3_600_000
      : clock.real + (at - clock.world) / clock.rate;

  /** Has a timer go off when the clock comes to its instant. */
  const wait = (id: number, timer: Due): void => {
    const { call, due } = timer;
    const armed = arm(
      () => {
        timers.delete(id);
        call();
      },
      Math.max(0, realAt(due) - realNow()),
    );
    timers.set(id, { ...timer, armed });
  };

  return {
    now,
    realAt,
    /** What the clock reads at the machine's instant `real`. */
    worldAt: (real: number): number => readAt(clock, real),
    setTimeout: (call: () => void, ms = 0): number => {
      timed += 1;
      const isPatience = ms >= SOCKET_LIMITS.silence;
      wait(timed, { call, due: now() + ms, isPatience });
      return timed;
    },
    clearTimeout: (id?: number): void => {
      const timer = id === undefined ? undefined : timers.get(id);
      if (id === undefined || timer === undefined) return;
      disarm(timer.armed);
      timers.delete(id);
    },
    /**
     * Has the clock go by `next`, and every timer with it. A leap to there uses
     * up nobody's patience: no page could have spoken in the time leapt over.
     */
    tell: (next: RehearsalClock): void => {
      const leapt = next.world - readAt(clock, next.real);
      clock = next;
      for (const [id, { armed, ...timer }] of timers) {
        disarm(armed);
        const { due, isPatience } = timer;
        wait(id, { ...timer, due: isPatience ? due + leapt : due });
      }
    },
  };
}
