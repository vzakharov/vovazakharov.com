import { stockOf, tileOf } from '../../design';
import {
  add,
  addBody,
  driven,
  leads,
  pace,
  plot,
  score,
  steer,
  WALL,
  when,
} from '../lib/draft';
import type { Write } from '../lib/gene';
import { placeTiles, quarryBodies, wantsThem } from '../lib/quarry';

/** Aims that are met by where things are. */
export const PLACING_AIMS = {
  deliver: (draft, rolls) => {
    const of = quarryBodies(draft, rolls, 3, { again: 40 });
    const to = placeTiles(draft, rolls, rolls.whole('places', 1, 3));
    when(draft, of, to, 'aim', [
      { do: 'end', to: 'a' },
      { do: 'tally' },
      score(100),
    ]);
    draft.aim = { want: 'tally', count: rolls.whole('count', 5, 9) };
    wantsThem(draft, [of], to);
  },
  sort: (draft, rolls) => {
    const of = quarryBodies(draft, rolls, 4, { again: 40 });
    const to = addBody(draft, {
      role: 'place',
      drive: { do: 'still' },
      size: 0.6,
      hued: true,
      stock: stockOf(2, { place: 'corners' }),
    });
    const quarry = draft.kinds[of];
    if (quarry?.form === 'body') draft.kinds[of] = { ...quarry, hued: true };
    when(
      draft,
      of,
      to,
      'aim',
      [{ do: 'end', to: 'a' }, { do: 'tally' }, score(100)],
      'same-hue',
    );
    when(draft, of, to, 'aim', [{ do: 'fling', to: 'a' }], 'other-hue');
    draft.aim = { want: 'tally', count: rolls.whole('count', 5, 8) };
    wantsThem(draft, [of], to);
  },
  settle: (draft, rolls) => {
    const count = rolls.whole('n', 2, 4);
    draft.board = { ...draft.board, wide: 16, tall: 12 };
    const to = add(
      draft,
      tileOf({ role: 'place', stock: stockOf(count, { place: 'scattered' }) }),
    );
    const of = add(
      draft,
      tileOf({
        role: 'quarry',
        solid: true,
        shoved: true,
        stock: stockOf(count + 1, { place: 'scattered' }),
      }),
    );
    draft.quarry.push(of);
    draft.aim = { want: 'none', of: to };
    plot(draft, ['open', 'pillars', 'blocks']);
    wantsThem(draft, [of], to);
  },
  part: (draft, rolls) => {
    const each = rolls.whole('n', 2, 4);
    const left = quarryBodies(draft, rolls, each);
    const right = quarryBodies(draft, rolls.under('right'), each);
    draft.aim = { want: 'apart', left, right };
    plot(draft, ['halves', 'open', 'pillars']);
    wantsThem(draft, [left, right], null);
  },
  huddle: (draft, rolls) => {
    const of = quarryBodies(draft, rolls, rolls.whole('n', 4, 7), { more: 1 });
    draft.aim = { want: 'together', of, within: 2.6 };
    leads(draft, of, of, 0.8);
    wantsThem(draft, [of], null);
  },
  pen: (draft, rolls) => {
    const of = quarryBodies(draft, rolls, rolls.whole('n', 2, 4));
    driven(draft, of, { do: 'patrol' }, 'cells');
    plot(draft, ['maze', 'caves', 'rooms', 'rings', 'pillars']);
    draft.aim = { want: 'penned', of, cells: rolls.whole('cells', 6, 12) };
    const fence = add(
      draft,
      tileOf({ role: 'tool', solid: true, stock: stockOf(0) }),
    );
    draft.need = { need: 'lay', of: fence };
  },
  enclose: (draft, rolls) => {
    const fills = add(
      draft,
      tileOf({ role: 'changed', solid: true, stock: stockOf(0) }),
    );
    const trail = add(draft, tileOf({ role: 'trail', stock: stockOf(0) }));
    draft.laws = { ...draft.laws, trail, fills };
    draft.board = { ...draft.board, wall: fills };
    draft.aim = {
      want: 'cover',
      of: fills,
      share: 0.5 + 0.2 * rolls.share('share'),
    };
    draft.kinds[WALL] = tileOf({ role: 'ground', stock: stockOf(0) });
    steer(draft, ['walk']);
    plot(draft, ['open']);
    const foe = addBody(draft, {
      role: 'foe',
      speed: pace(draft, 5),
      size: 0.5,
      drive: { do: 'drift' },
      gait: 'free',
      stock: stockOf(rolls.whole('foes', 1, 2), { place: 'centre', more: 1 }),
    });
    draft.foes.push(foe);
    when(draft, foe, trail, 'peril', [{ do: 'cost' }]);
    when(draft, 0, trail, 'peril', [{ do: 'end', to: 'a' }]);
    when(draft, 0, foe, 'peril', [{ do: 'end', to: 'a' }]);
  },
  join: (draft) => {
    const from = add(
      draft,
      tileOf({
        role: 'place',
        solid: true,
        stock: stockOf(1, { place: 'edges' }),
      }),
    );
    const to = add(
      draft,
      tileOf({
        role: 'place',
        solid: true,
        stock: stockOf(2, { place: 'far' }),
      }),
    );
    const by = add(draft, tileOf({ role: 'changed', stock: stockOf(0) }));
    draft.changed = by;
    draft.quarry.push(from);
    draft.aim = { want: 'joined', from, to, by };
    plot(draft, ['blocks', 'pillars', 'open', 'caves']);
    leads(draft, by, to, 1);
    leads(draft, by, from, 1);
    draft.need = { need: 'lay', of: by };
  },
  grow: (draft, rolls) => {
    const flower = add(draft, tileOf({ role: 'changed', stock: stockOf(0) }));
    const seed = add(
      draft,
      tileOf({
        role: 'quarry',
        stock: stockOf(0),
        fades: { after: rolls.whole('after', 80, 160), into: flower },
      }),
    );
    draft.changed = flower;
    draft.quarry.push(seed);
    const count = rolls.whole('count', 8, 14);
    draft.aim = { want: 'many', of: flower, count };
    draft.need = { need: 'lay', of: seed };
  },
} satisfies Record<string, Write>;
