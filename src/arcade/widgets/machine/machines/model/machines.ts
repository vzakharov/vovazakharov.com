import type { WithKey } from '@/kernel/shared/typings';

import { rollsOf } from '@/arcade/shared/rolls';
import { everyAct, type Slot } from '@/arcade/entities/game';
import { type Glyphs, paintFault } from '@/arcade/features/picture';

import { msOf } from '../../asks';
import { summonComposer } from '../../composer';
import { summonCritic } from '../../critic';
import { type Held, heldOf, holdingOf, type Known } from '../../holding';
import { summonPainter } from '../../painter';
import { playedBy, playedByExpert } from '../../play';
import { stashOf } from '../../stash';
import { compositionsBy } from './compositions';
import type { Machine, Machines } from './machine';
import { picturesBy } from './pictures';
import { searchOn } from './search';

/** How many machines keep what they hold at hand; any other makes it again. */
const KEPT = 24;

/** Seconds in which a search is most of the way through, as far as the glass lets on. */
const SEARCHED_IN = 2.5;

const nothing = (): void => undefined;

/** What a machine is known by. */
type Tag = WithKey & {
  /** The number its boot is rolled from. */
  number: string;
  glyphs: Glyphs | null;
};

type CreateMachines = {
  /** How many critics look for games at a time. */
  crew?: number;
  /** A critic. */
  summon?: () => Worker;
  /** Whoever paints what machines show while nobody plays them. */
  engage?: () => Worker;
  /** Whoever composes what they sound like. */
  commission?: () => Worker;
  /** The best score whoever is here has had with a sentence's game; null for none. */
  bestOf?: (text: string) => number | null;
};

/** `slot`, as it is known among the asks. */
const keyOf = ({ number, strangeness }: Slot): string =>
  `${number}/${String(strangeness)}`;

/** Machines for whoever stands them in a room or on a page; one lot is enough for all of them. */
export function createMachines({
  crew = 2,
  summon = summonCritic,
  engage = summonPainter,
  commission = summonComposer,
  bestOf = () => null,
}: CreateMachines = {}): Machines {
  const machines = new Map<string, Machine>();
  const known = new Map<string, Known>();
  const kept = stashOf<Held>(KEPT);
  /** Whether a worker has failed to come, or fallen over. */
  let isOutOfOrder = false;
  const hired = (from: () => Worker) => (): Worker => {
    const worker = from();
    worker.addEventListener('error', () => {
      isOutOfOrder = true;
    });
    return worker;
  };
  const pictures = picturesBy(hired(engage));
  const { composerOf, dispose: silence } = compositionsBy(hired(commission));
  let plays = 0;

  const learn = (key: string, found: Known): void => {
    known.set(key, found);
    kept.drop(key);
  };
  const search = searchOn({ summon: hired(summon), crew, found: learn });

  /** What `key` holds, made again where it was let go; null until it has been found. */
  const keeping = ({ key, glyphs }: Tag): Held | null => {
    const found = known.get(key);
    if (found === undefined) return null;
    const mine = kept.get(key) ?? heldOf(found, { glyphs, composerOf });
    kept.put(key, mine);
    return mine;
  };
  const machineOf = (tag: Tag): Machine => {
    const { key, number, glyphs } = tag;
    const since = performance.now();
    const held = (): Held | null => keeping(tag);
    return {
      held,
      show: (moment, glass, recorded = []) => {
        if (isOutOfOrder) {
          const seconds = msOf(moment) / 1000;
          paintFault({ rolls: rollsOf(number), seconds }, glass);
          return true;
        }
        const found = known.get(key) ?? null;
        const ask = { key, known: found, glyphs, moment };
        if (found !== null) {
          const best = bestOf(found.text);
          const idle = { ...ask, paint: 'idle', recorded, best } as const;
          return pictures.show(idle, glass);
        }
        const waited = (performance.now() - since) / 1000;
        const done = 1 - Math.exp(-waited / SEARCHED_IN);
        const booting = { number, done };
        return pictures.show({ ...ask, paint: 'boot', booting }, glass);
      },
      marquee: (glass) => {
        const found = known.get(key);
        if (found === undefined) return false;
        const ask = { key, known: found, glyphs };
        return pictures.marquee({ ...ask, paint: 'marquee' }, glass);
      },
      call: ({ context, out }, epochMs) =>
        held()?.sound.call(context, out, epochMs / 1000) ?? nothing,
      play: (heard) => {
        const mine = held();
        if (mine === null) return null;
        plays += 1;
        const seed = Math.floor(performance.timeOrigin + performance.now());
        return playedBy(mine, heard, seed + plays);
      },
      demo: (heard) => {
        const mine = held();
        if (mine === null) return null;
        return mine.verdict && playedByExpert(mine, heard);
      },
    };
  };
  const standing = (tag: Tag): Machine => {
    const machine = machines.get(tag.key) ?? machineOf(tag);
    machines.set(tag.key, machine);
    return machine;
  };

  return {
    at: (slot, glyphs = null) => {
      const key = keyOf(slot);
      search.ask({ key, ask: 'find', slot });
      const { number } = slot;
      return standing({ key, number, glyphs });
    },
    saying: (text) => {
      const holding = holdingOf(text);
      if (!('game' in holding)) return holding;
      const key = holding.text;
      if (!known.has(key)) {
        const sayings = everyAct(holding.acts).map(({ words }) => words);
        known.set(key, { text: key, sayings, verdicts: null });
      }
      search.ask({ key, ask: 'judge', text: key });
      return standing({ key, number: '0', glyphs: null });
    },
    prefer: (slots) => {
      search.prefer(slots.map((slot) => keyOf(slot)));
    },
    dispose: () => {
      search.dispose();
      pictures.dispose();
      silence();
      machines.clear();
      kept.clear();
    },
  };
}
