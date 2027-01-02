import type { GridSquare } from '../../floor';
import type { WithSideDice } from '../../line';
import type { WithLines } from '../../metro';
import type { Room } from '../../room';
import type { Service } from '../../train';
import { squareHolding, squareKey } from './told-walls';

/** The lines that run by a square of rooms, the nearest first, as numbers, and the services of those asked for. */
export type ServicesTold = {
  numbers: readonly number[];
  services: readonly Service[];
};

/** The metro's lines and their trains, as a maze keeps them once they are laid. */
export type Served = WithSideDice & {
  /** The services of the lines by a room, the nearest first, as far as they are laid: the asking lays one stretch more of what is not. */
  servicesBy: (room: Room) => readonly Service[];
  /** Whether all the lines by a square are laid, so that asking for them costs nothing. */
  isServed: (square: GridSquare) => boolean;
  /** All there is to tell another copy of the maze of the lines by a square, but for the services of the lines it has. */
  servicesToTell: (
    square: GridSquare,
    known: readonly number[],
  ) => ServicesTold;
  /** Takes in what another copy of the maze tells. */
  tellServices: (square: GridSquare, told: ServicesTold) => void;
  /** The numbers of the lines that are laid. */
  servicesKnown: () => readonly number[];
};

/** More lines than are ever by one place: the one least lately asked after is let go first. */
const KEPT_LINES = 48;
/** How many squares' lines are remembered. */
const KEPT_SQUARES = 2 ** 10;

/** Keeps `value` as the latest of `most`, letting the oldest go for it. */
function keep<Key, Value>(
  kept: Map<Key, Value>,
  most: number,
  key: Key,
  value: Value,
): void {
  kept.delete(key);
  kept.set(key, value);
  const [oldest] = kept.keys();
  if (kept.size > most && oldest !== undefined) kept.delete(oldest);
}

export function servedFrom({ linesBy, layingLine, sideOf }: WithLines): Served {
  const services = new Map<number, Service>();
  const bySquare = new Map<string, readonly number[]>();
  /** The line being laid, and how far that is. */
  let begun: { number: number; steps: ReturnType<typeof layingLine> } | null =
    null;

  function numbersBy(square: GridSquare): readonly number[] {
    const key = squareKey(square);
    const numbers = bySquare.get(key) ?? linesBy(square);
    keep(bySquare, KEPT_SQUARES, key, numbers);
    return numbers;
  }

  /** Lays one stretch more of the line that is begun, or begins with that of `number`, and keeps what is whole. */
  function layOn(number: number): void {
    begun ??= { number, steps: layingLine(number) };
    const { done, value } = begun.steps.next();
    if (done !== true) return;
    if (value === null) throw new Error(`No line of number ${begun.number}`);
    keep(services, KEPT_LINES, begun.number, value);
    begun = null;
  }

  function wholeOf(number: number): Service {
    for (;;) {
      const service = services.get(number);
      if (service !== undefined) return service;
      layOn(number);
    }
  }

  return {
    sideOf,
    servicesBy: (room) => {
      const numbers = numbersBy(squareHolding(room));
      const next = numbers.find((number) => !services.has(number));
      if (next !== undefined) layOn(next);
      return numbers.flatMap((number) => {
        const service = services.get(number);
        if (service === undefined) return [];
        keep(services, KEPT_LINES, number, service);
        return [service];
      });
    },
    isServed: (square) =>
      bySquare
        .get(squareKey(square))
        ?.every((number) => services.has(number)) ?? false,
    servicesToTell: (square, known) => {
      const numbers = numbersBy(square);
      const unknown = numbers.filter((number) => !known.includes(number));
      return { numbers, services: unknown.map((number) => wholeOf(number)) };
    },
    tellServices: (square, told) => {
      keep(bySquare, KEPT_SQUARES, squareKey(square), told.numbers);
      for (const service of told.services) {
        keep(services, KEPT_LINES, service.line.number, service);
      }
    },
    servicesKnown: () => [...services.keys()],
  };
}
