import type { Glass } from '@/arcade/shared/glass';
import { rollsOf } from '@/arcade/shared/rolls';
import {
  everyAct,
  type Found,
  type Slot,
  verdictOn,
} from '@/arcade/entities/game';
import { type Glyphs, paintBoot } from '@/arcade/features/picture';

import { type Attract, attracting } from './attract';
import { holdingOf } from './holding';
import type { Held, Machine, Machines } from './machine';
import { playedBy, playedByExpert } from './plays';
import { searchOn } from './search';

/** How many machines keep their pictures and tunes at hand; any other makes them again. */
const KEPT = 24;

/** Seconds in which a search is most of the way through, as far as the glass lets on. */
const SEARCHED_IN = 2.5;

const summonCritic = (): Worker =>
  new Worker(new URL('critic-worker.ts', import.meta.url), { type: 'module' });

const nothing = (): void => undefined;

/** What a machine is known by. */
type Tag = {
  key: string;
  /** The number its boot is rolled from. */
  number: string;
  glyphs: Glyphs | null;
};

/** What has been found out of a machine: its sentence, and once there are any the verdicts on it. */
type Known = { text: string; verdicts: Found['verdicts'] | null };

type CreateMachines = {
  /** How many critics look for games at a time. */
  crew?: number;
  /** A critic. */
  summon?: () => Worker;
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
  bestOf = () => null,
}: CreateMachines = {}): Machines {
  const machines = new Map<string, Machine>();
  const known = new Map<string, Known>();
  type Kept = { held: Held; attract: Attract };
  const kept = new Map<string, Kept>();
  let plays = 0;

  const learn = (key: string, found: Found): void => {
    known.set(key, found);
    kept.delete(key);
  };
  const search = searchOn({ summon, crew, found: learn });

  const made = ({ text, verdicts }: Known, glyphs: Glyphs | null): Kept => {
    const holding = holdingOf(text, glyphs);
    if (!('game' in holding)) throw new Error(`Says no game: ${text}`);
    const seen = verdicts ?? [];
    const all = everyAct(holding.acts).flatMap((act, nth) => {
      const verdict = seen[nth];
      return verdict === undefined ? [] : [[act, verdict] as const];
    });
    const held = {
      ...holding,
      verdict: seen.length === 0 ? null : verdictOn(seen),
      verdicts: new Map(all),
    };
    return { held, attract: attracting(held, () => bestOf(text)) };
  };
  /** What `key` holds, made again where it was let go. */
  const keeping = ({ key, glyphs }: Tag): Kept | null => {
    const found = known.get(key);
    if (found === undefined) return null;
    const mine = kept.get(key) ?? made(found, glyphs);
    // The one asked for last is the last to go.
    kept.delete(key);
    kept.set(key, mine);
    const [oldest] = kept.keys();
    if (kept.size > KEPT && oldest !== undefined) kept.delete(oldest);
    return mine;
  };
  const machineOf = (tag: Tag): Machine => {
    const since = performance.now();
    const boot = (seconds: number, glass: Glass): void => {
      const waited = (performance.now() - since) / 1000;
      const done = 1 - Math.exp(-waited / SEARCHED_IN);
      const { number, glyphs } = tag;
      paintBoot({ rolls: rollsOf(number), glyphs, seconds, done }, glass);
    };
    const held = (): Held | null => keeping(tag)?.held ?? null;
    return {
      held,
      show: (epochMs, glass) => {
        const seconds = epochMs / 1000;
        const mine = keeping(tag);
        if (mine === null) boot(seconds, glass);
        else mine.attract.paint(seconds, glass);
      },
      turnedAt: (epochMs) => {
        const mine = keeping(tag);
        return mine && mine.attract.turnedAt(epochMs / 1000) * 1000;
      },
      marquee: (glass) => {
        const mine = held();
        if (mine === null) glass.pixels.fill(0);
        else mine.picture.marquee(glass);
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
      const holding = holdingOf(text, null);
      if (!('game' in holding)) return holding;
      const key = holding.text;
      if (!known.has(key)) known.set(key, { text: key, verdicts: null });
      search.ask({ key, ask: 'judge', text: key });
      return standing({ key, number: '0', glyphs: null });
    },
    prefer: (slots) => {
      search.prefer(slots.map((slot) => keyOf(slot)));
    },
    dispose: () => {
      search.dispose();
      machines.clear();
      kept.clear();
    },
  };
}
