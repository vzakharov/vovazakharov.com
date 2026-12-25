import { stockOf, tileOf } from '../../design';
import { add, addBody, crowd, leads, pace, score, when } from '../lib/draft';
import type { Write } from '../lib/gene';
import { asks, seconds } from '../lib/quarry';

/** Aims that are met by holding out. */
export const LASTING_AIMS = {
  outlast: (draft, rolls) => {
    draft.aim = { want: 'last', ticks: seconds(rolls, 22, 32) };
  },
  guard: (draft, rolls) => {
    const wards = rolls.whole('wards', 3, 5);
    const ward = addBody(draft, {
      role: 'ward',
      speed: 1.6,
      drive: { do: rolls.among('ward', ['still', 'wander'] as const) },
      stock: stockOf(wards, {
        place: rolls.among('where', ['clump', 'bottom', 'corners'] as const),
      }),
    });
    const of = addBody(draft, {
      role: 'foe',
      drive: { do: 'chase', whom: ward },
      speed: pace(draft, 2 + rolls.share('speed')),
      stock: stockOf(crowd(draft, 3), { place: 'edges', again: 50, more: 1 }),
    });
    draft.foes.push(of);
    when(draft, of, ward, 'peril', [{ do: 'end', to: 'b' }]);
    leads(draft, of, ward, -0.8);
    draft.aim = { want: 'last', ticks: seconds(rolls, 24, 34) };
    draft.losses.push({ when: 'fewer', of: ward, than: 1 });
    asks(draft, { of, into: 'end', also: [score(50)] });
  },
  escort: (draft, rolls) => {
    const gate = addBody(draft, {
      role: 'place',
      drive: { do: 'still' },
      size: 0.6,
      stock: stockOf(1, { place: 'across' }),
    });
    const ward = addBody(draft, {
      role: 'ward',
      speed: 2.4,
      drive: { do: 'chase', whom: gate },
      stock: stockOf(1, { place: 'near', again: 60 }),
    });
    const of = addBody(draft, {
      role: 'foe',
      speed: pace(draft, 3),
      drive: { do: rolls.among('foe', ['patrol', 'wander'] as const) },
      stock: stockOf(crowd(draft, 5), { place: 'far', again: 90, more: 1 }),
    });
    draft.foes.push(of);
    when(draft, ward, gate, 'aim', [
      { do: 'end', to: 'a' },
      { do: 'tally' },
      score(200),
    ]);
    when(draft, of, ward, 'peril', [{ do: 'end', to: 'b' }, { do: 'cost' }]);
    leads(draft, ward, gate, 0.6);
    leads(draft, of, ward, -0.8);
    draft.aim = { want: 'tally', count: rolls.whole('count', 3, 5) };
    asks(draft, { of, into: 'end', also: [score(20)] });
  },
  stoke: (draft, rolls) => {
    const of = add(
      draft,
      tileOf({
        role: 'supply',
        stock: stockOf(rolls.whole('n', 2, 4), { place: 'far', again: 30 }),
      }),
    );
    draft.meter = { full: 100, drains: 7 * draft.heat };
    draft.losses.push({ when: 'empty' });
    draft.aim = { want: 'last', ticks: seconds(rolls, 28, 38) };
    asks(draft, {
      of,
      into: 'end',
      also: [{ do: 'meter', by: 22 }, score(10)],
    });
  },
} satisfies Record<string, Write>;
