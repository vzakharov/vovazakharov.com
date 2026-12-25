import { mock } from 'node:test';

import type { Play } from '@/arcade/widgets/machine';

import type { Seated, Seating } from '@/cube/shared/backend-protocol';

import type { Seats } from './world';

/** The machine every test sits at. */
export const MACHINE = '10/4.5/0';

/** A world that keeps what it is said of machines, and says what a test has it say. */
export function worldOfSeats() {
  const heard = new Set<(seated: Seated) => void>();
  const said: Seating[] = [];
  let isUp = true;
  let epoch = 1;
  const seats: Seats = {
    sit: (seating) => {
      if (isUp) said.push(seating);
      return isUp;
    },
    onSeated: (seen) => {
      heard.add(seen);
      return () => {
        heard.delete(seen);
      };
    },
    epoch: () => epoch,
  };
  return {
    seats,
    /** What it was said since this was last asked. */
    said: () => said.splice(0),
    tell: (seated: Seated): void => {
      for (const seen of heard) seen(seated);
    },
    lose: (): void => {
      isUp = false;
    },
    comeBack: (): void => {
      isUp = true;
      epoch += 1;
    },
  };
}

/** A page's clock that goes on only as it is told to, by milliseconds. */
export function clockHeld() {
  let now = 1000;
  mock.method(performance, 'now', () => now);
  return (by: number): void => {
    now += by;
  };
}

const nothing = (): void => undefined;

/** A play that has run for as long and been pressed as often as a test says. */
export function playSaid(seed = 7) {
  const presses: number[] = [];
  let ticks = 0;
  const play: Play = {
    text: 'hunt by shoot #7',
    seed,
    presses,
    ticks: () => ticks,
    standing: () => {
      throw new Error('Nobody asks how it stands.');
    },
    isLost: () => false,
    isOver: () => false,
    isFeat: () => false,
    frame: nothing,
    dispose: nothing,
  };
  return {
    play,
    goOn: (by: number, ...pressed: number[]): void => {
      ticks += by;
      presses.push(...pressed);
    },
  };
}
