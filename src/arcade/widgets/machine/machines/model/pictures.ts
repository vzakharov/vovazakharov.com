import type { CanDispose } from '@/kernel/shared/typings';

import { blankGlass, type Glass } from '@/arcade/shared/glass';

import {
  type Moment,
  msApart,
  type PaintAsk,
  type Painted,
  type Wanted,
} from '../../asks';
import type { Known } from '../../holding';
import { stashOf } from '../../stash';

/** How many pictures that have come wait for whoever asked: a machine may be out of sight by then. */
const WAITING = 16;

/** Milliseconds between two calls for a machine's glass after which whoever called had gone, and came to another time. */
const AWAY = 2500;

/** A picture wanted, with all that is known of its machine; null while nothing is. */
type Asked = Wanted & { known: Known | null };

/**
 * Pictures of machines from a painter in a worker. Each call puts on the glass
 * what has come of the calls before it and says whether anything had; the glass
 * is left as it was otherwise.
 */
export type Pictures = CanDispose & {
  marquee: (ask: Asked & { paint: 'marquee' }, glass: Glass) => boolean;
  show: (ask: Asked & { moment: Moment }, glass: Glass) => boolean;
};

export function picturesBy(summon: () => Worker): Pictures {
  let painter: Worker | null = null;
  /** What is being painted, by machine and by what of it. */
  const asked = new Set<string>();
  /** The moment each glass was last called for. */
  const called = new Map<string, Moment>();
  /** What was asked for at another time than the one it would be shown at. */
  const past = new Set<string>();
  /** What the painter has been told of each machine. */
  const told = new Map<string, Known | null>();
  const come = stashOf<Glass>(WAITING);
  /** Glasses whose pictures have been put up, to be painted on again. */
  const spare: Glass[] = [];

  const summoned = (): Worker => {
    const worker = summon();
    worker.addEventListener('message', ({ data }: MessageEvent<Painted>) => {
      if ('failed' in data) throw new Error(data.failed);
      const { paint, painted, key } = data;
      const name = `${paint} ${key}`;
      come.put(name, painted);
      asked.delete(name);
    });
    return worker;
  };
  const glassLike = ({ wide, tall }: Glass): Glass => {
    const at = spare.findIndex((one) => one.wide === wide && one.tall === tall);
    return spare.splice(at, at === -1 ? 0 : 1)[0] ?? blankGlass(wide, tall);
  };
  const take = (name: string, glass: Glass): boolean => {
    const painted = come.get(name);
    if (painted === undefined) return false;
    come.drop(name);
    spare.push(painted);
    if (past.delete(name)) return false;
    glass.pixels.set(painted.pixels);
    return true;
  };
  /** However late a picture comes, it is shown to whoever has stood there since it was asked for. */
  const standBy = (name: string, moment: Moment): void => {
    const last = called.get(name);
    called.set(name, moment);
    if (last !== undefined && msApart(last, moment) > AWAY) past.add(name);
  };
  const send = ({ known, ...ask }: Asked, name: string, glass: Glass): void => {
    if (asked.has(name)) return;
    const onto = glassLike(glass);
    asked.add(name);
    painter ??= summoned();
    const news = told.get(ask.key) === known ? null : known;
    told.set(ask.key, known);
    const all: PaintAsk = { ...ask, news, onto };
    painter.postMessage(all, [onto.pixels.buffer]);
  };

  return {
    marquee: (ask, glass) => {
      const name = `${ask.paint} ${ask.key}`;
      if (take(name, glass)) return true;
      send(ask, name, glass);
      return false;
    },
    show: (ask, glass) => {
      const name = `${ask.paint} ${ask.key}`;
      standBy(name, ask.moment);
      const isShown = take(name, glass);
      send(ask, name, glass);
      return isShown;
    },
    dispose: () => {
      painter?.terminate();
    },
  };
}
