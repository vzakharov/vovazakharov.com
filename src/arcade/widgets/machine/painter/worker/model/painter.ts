import { pick } from '@/kernel/shared/lib/collections';
import { asError } from '@/kernel/shared/lib/error-class';

import { rollsOf } from '@/arcade/shared/rolls';
import { paintBoot } from '@/arcade/features/picture';

import { msOf, type PaintAsk, type Painted } from '../../../asks';
import { type Held, heldOf, type Known } from '../../../holding';
import { stashOf } from '../../../stash';
import { type Attract, attracting } from '../../attract';

/** How many machines keep their pictures at hand; any other makes them again. */
const KEPT = 24;

/** Paints what machines nobody plays show, for as long as it is asked to. */
export function painterOf(): (ask: PaintAsk) => Painted {
  const known = new Map<string, Known>();
  const kept = stashOf<{ held: Held; attract: Attract }>(KEPT);

  const keeping = ({ key, glyphs }: PaintAsk) => {
    const at = kept.get(key);
    if (at !== undefined) return at;
    const found = known.get(key);
    if (found === undefined) throw new Error(`No game is known at ${key}`);
    const held = heldOf(found, { glyphs });
    const made = { held, attract: attracting(held) };
    kept.put(key, made);
    return made;
  };
  const paint = (ask: PaintAsk): void => {
    const { key, news, glyphs, onto } = ask;
    if (news !== null) {
      known.set(key, news);
      kept.drop(key);
    }
    switch (ask.paint) {
      case 'marquee': {
        keeping(ask).held.picture.marquee(onto);
        break;
      }
      case 'idle': {
        const { moment } = ask;
        keeping(ask).attract.paint(moment, ask, onto);
        break;
      }
      case 'boot': {
        const { moment, booting } = ask;
        const { number, progress } = booting;
        const rolls = rollsOf(number);
        paintBoot(
          { rolls, glyphs, seconds: msOf(moment) / 1000, progress },
          onto,
        );
        break;
      }
      default: {
        throw new TypeError(`No such ask: ${String(ask satisfies never)}`);
      }
    }
  };

  return (ask) => {
    try {
      paint(ask);
      return { ...pick(ask, 'key', 'paint'), painted: ask.onto };
    } catch (error) {
      // A throw in a worker reaches no listener of the page's, so it is posted.
      return { failed: asError(error).message };
    }
  };
}
