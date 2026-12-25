import { bodyOf, CONTROLS, stockOf, tileOf } from '../../design';
import { COURTS_FOR } from '../config/pairs';
import { add, leads, pace, plot, score, steer, when } from '../lib/draft';
import type { Write } from '../lib/gene';
import { quarryBodies, wantsThem } from '../lib/quarry';

/** Aims that somebody else has too. */
export const RIVAL_AIMS = {
  outplay: (draft, rolls) => {
    const theirs = add(
      draft,
      tileOf({ role: 'place', stock: stockOf(1, { place: 'theirs' }) }),
    );
    const ours = add(
      draft,
      tileOf({ role: 'hazard', stock: stockOf(1, { place: 'ours' }) }),
    );
    const of = quarryBodies(draft, rolls, 1, { place: 'centre', again: 45 });
    draft.rival = add(
      draft,
      bodyOf({
        role: 'foe',
        drive: {
          do: 'rally',
          whom: of,
          errs: (1.1 + 0.7 * rolls.share('errs')) / draft.heat,
        },
        speed: pace(draft, 5 + 2 * rolls.share('rival')),
        size: 0.5,
        stock: stockOf(1, { place: 'theirs' }),
      }),
    );
    when(draft, of, theirs, 'aim', [
      { do: 'end', to: 'a' },
      { do: 'tally' },
      score(100),
    ]);
    when(draft, of, ours, 'peril', [{ do: 'end', to: 'a' }, { do: 'cost' }]);
    when(draft, draft.rival, of, 'peril', [{ do: 'bounce', to: 'b' }]);
    leads(draft, of, ours, -0.8);
    leads(draft, of, theirs, 0.4);
    draft.aim = { want: 'tally', count: rolls.whole('count', 3, 5) };
    steer(
      draft,
      CONTROLS.filter((control) => control in COURTS_FOR),
    );
    plot(draft, ['open', 'pillars', 'halves']);
    wantsThem(draft, [of], theirs);
  },
} satisfies Record<string, Write>;
