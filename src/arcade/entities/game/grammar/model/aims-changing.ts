import { NOTHING, stockOf } from '../../design';
import { addBody, crowd, driven, score } from '../lib/draft';
import type { Write } from '../lib/gene';
import {
  asks,
  changedTile,
  quarryBodies,
  quarryTiles,
  seconds,
} from '../lib/quarry';

/** Aims that are met by making something of things. */
export const CHANGING_AIMS = {
  gather: (draft, rolls) => {
    const of = quarryTiles(draft, rolls);
    draft.aim = { want: 'none', of };
    asks(draft, { of, into: 'end', also: [score(10)] });
  },
  hunt: (draft, rolls) => {
    const of = quarryBodies(
      draft,
      rolls,
      crowd(draft, rolls.whole('n', 4, 9)),
      {
        more: 1,
      },
    );
    draft.aim = { want: 'none', of };
    asks(draft, { of, into: 'end', also: [score(50)] });
  },
  turn: (draft, rolls) => {
    const of = quarryTiles(draft, rolls);
    draft.aim = { want: 'none', of };
    asks(draft, { of, into: changedTile(draft), also: [score(10)] });
  },
  paint: (draft, rolls) => {
    draft.board = {
      ...draft.board,
      wide: rolls.whole('wide', 14, 18),
      tall: rolls.whole('tall', 10, 13),
    };
    const of = quarryTiles(draft, rolls, stockOf(1, { place: 'everywhere' }));
    draft.aim = { want: 'none', of };
    asks(draft, { of, into: changedTile(draft), also: [score(5)] });
  },
  convert: (draft, rolls) => {
    const of = quarryBodies(draft, rolls, rolls.whole('n', 5, 9), { more: 1 });
    const changed = addBody(draft, {
      role: 'changed',
      speed: 2.5,
      drive: { do: rolls.among('then', ['wander', 'still'] as const) },
      stock: stockOf(0),
    });
    draft.changed = changed;
    draft.aim = { want: 'none', of };
    asks(draft, { of, into: changed, also: [score(50)] });
  },
  fetch: (draft, rolls) => {
    const stock = stockOf(rolls.whole('n', 1, 3), { place: 'far', again: 9 });
    const place = rolls.happens('shores', 0.35) ? 'across' : 'far';
    const of = quarryTiles(draft, rolls, { ...stock, place });
    draft.aim = { want: 'tally', count: rolls.whole('count', 7, 12) };
    asks(draft, { of, into: 'end', also: [{ do: 'tally' }, score(25)] });
  },
  balance: (draft, rolls) => {
    const of = quarryBodies(draft, rolls, 5);
    const quarry = draft.kinds[of];
    if (quarry !== undefined) {
      const every = Math.round(rolls.whole('every', 260, 380) / draft.heat);
      quarry.emits = { kind: of, every, aimed: false };
    }
    const ticks = seconds(rolls, 18, 26);
    draft.aim = { want: 'band', of, least: 3, most: 8, ticks };
    draft.losses.push(
      { when: 'more', of, than: 12 },
      { when: 'fewer', of, than: 1 },
    );
    asks(draft, { of, into: 'end', also: [score(20)] });
  },
  trim: (draft, rolls) => {
    const of = quarryTiles(draft, rolls, stockOf(8, { place: 'clump' }));
    const quarry = draft.kinds[of];
    if (quarry?.form === 'tile') {
      quarry.spreads = {
        every: Math.round(70 / draft.heat),
        chance: 0.4 + 0.3 * rolls.share('chance'),
        over: NOTHING,
      };
    }
    const ticks = seconds(rolls, 18, 26);
    draft.aim = { want: 'band', of, least: 6, most: 40, ticks };
    draft.losses.push(
      { when: 'more', of, than: 90 },
      { when: 'fewer', of, than: 1 },
    );
    asks(draft, { of, into: 'end', also: [score(5)] });
  },
  order: (draft, rolls) => {
    const count = rolls.whole('n', 4, 6);
    const of = quarryBodies(draft, rolls, count, { place: 'scattered' });
    driven(draft, of, { do: 'still' });
    draft.aim = { want: 'order', of, count };
    asks(draft, { of, into: 'same', also: [{ do: 'tally' }, score(40)] });
  },
} satisfies Record<string, Write>;
