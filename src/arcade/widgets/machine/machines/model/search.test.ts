import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Answer, Ask, Order, Sought } from '../../asks';
import type { Known } from '../../holding';
import { promptWorker } from '../../workers.test-kit';
import { searchOn } from './search';

const KNOWN: Known = { text: 'TEXT', sayings: [], verdicts: [] };

const sought = (key: string): Sought => ({ key, ask: 'judge', text: key });

/** A critic, and all it has been told. */
type Critic = { worker: Worker; heard: Array<Ask | Order> };

const say = ({ worker }: Critic, data: Answer): void => {
  worker.dispatchEvent(Object.assign(new Event('message'), { data }));
};

/** A search whose critics say nothing until they are made to; earlier visits found the games of `kept`. */
function searching(kept: readonly string[]) {
  const found: string[] = [];
  const critics: Critic[] = [];
  const search = searchOn({
    summon: () => {
      const worker = promptWorker(null);
      const heard: Array<Ask | Order> = [];
      worker.postMessage = (told: Ask | Order) => {
        heard.push(told);
      };
      critics.push({ worker, heard });
      return worker;
    },
    found: (key) => {
      found.push(key);
    },
  });
  /** Has the clerk answer all it has been asked. */
  const recalled = (): void => {
    for (const critic of critics) {
      for (const told of critic.heard.splice(0)) {
        if ('order' in told || told.ask !== 'recall') critic.heard.push(told);
        else {
          const { key } = told;
          say(critic, { key, found: kept.includes(key) ? KNOWN : null });
        }
      }
    }
  };
  const heard = (): Array<Ask | Order> =>
    critics.flatMap((critic) => critic.heard);
  return {
    search,
    found,
    recalled,
    critics,
    /** What a critic was given to look for, and the order it was last told. */
    given: () => heard().flatMap((told) => ('order' in told ? [] : [told.key])),
    order: () =>
      heard()
        .flatMap((told) => ('order' in told ? [told.order] : []))
        .at(-1),
  };
}

describe('searchOn', () => {
  it('looks for no game that an earlier visit found', () => {
    const { search, found, recalled, given } = searching(['kept']);
    search.seek([sought('kept'), sought('new')]);
    recalled();
    assert.deepEqual(found, ['kept']);
    assert.deepEqual(given(), ['new']);
  });

  it('has the machines around first, as they stand, and then the last asked for', () => {
    const { search, order } = searching([]);
    for (const key of ['one', 'two']) search.ask(sought(key));
    assert.deepEqual(order(), ['two', 'one']);
    search.seek([sought('near'), sought('far')]);
    assert.deepEqual(order(), ['near', 'far', 'two', 'one']);
    search.seek([sought('far')]);
    assert.deepEqual(order(), ['far', 'two', 'one']);
  });

  it('asks for a machine once, however often somebody wants it', () => {
    const { search, found, recalled, given, critics } = searching([]);
    for (let nth = 0; nth < 3; nth += 1) {
      search.ask(sought('one'));
      search.seek([sought('one')]);
    }
    recalled();
    assert.deepEqual(given(), ['one']);
    for (const critic of critics) {
      if (critic.heard.some((told) => 'text' in told)) {
        say(critic, { key: 'one', found: KNOWN });
      }
    }
    search.ask(sought('one'));
    recalled();
    assert.deepEqual(found, ['one']);
    assert.deepEqual(given(), ['one']);
  });
});
