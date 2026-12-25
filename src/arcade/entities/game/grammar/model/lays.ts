import { NOTHING } from '../../design';
import type { LayGene } from '../config/genes';
import {
  type Draft,
  hurts,
  leads,
  type Need,
  steer,
  steersBy,
  tileIn,
} from '../lib/draft';
import type { Link } from '../lib/gene';

type Asked = Extract<Need, { need: 'lay' }>;

const isSolid = (draft: Draft, { of }: Asked): boolean =>
  tileIn(draft, of)?.solid === true;

const isFire = (draft: Draft, { of }: Asked): boolean =>
  tileIn(draft, of)?.role === 'hazard';

export const LAY_LINKS: Record<LayGene, Link<Asked>> = {
  trail: {
    fits: (draft, asked) =>
      !isSolid(draft, asked) &&
      !isFire(draft, asked) &&
      draft.laws.trail === NOTHING &&
      steersBy(draft, ['walk', 'glide']),
    write: (draft, { of }) => {
      steer(draft, ['walk', 'glide']);
      draft.laws = { ...draft.laws, trail: of };
      draft.need = { need: 'nothing' };
    },
  },
  lay: {
    fits: (draft, asked) =>
      draft.deed === null &&
      !isSolid(draft, asked) &&
      steersBy(draft, ['walk', 'float', 'skid', 'run']),
    write: (draft, asked, rolls) => {
      const { of } = asked;
      steer(draft, ['walk', 'float', 'skid', 'run']);
      const every = isFire(draft, asked) ? rolls.whole('every', 45, 90) : 8;
      draft.deed = { do: 'lay', kind: of, every, most: 200, cost: 0 };
      if (isFire(draft, asked)) {
        for (const { b } of draft.reactions) leads(draft, 0, b, 0.3);
      }
      draft.need = { need: 'nothing' };
    },
  },
  build: {
    fits: (draft, asked) =>
      draft.deed === null && !isFire(draft, asked) && steersBy(draft, ['walk']),
    write: (draft, asked, rolls) => {
      const { of } = asked;
      steer(draft, ['walk']);
      draft.deed = { do: 'build', kind: of, every: 6, cost: 0 };
      // What is penned bites back now and then.
      for (const kind of draft.quarry) {
        const isBiting = isSolid(draft, asked) && rolls.happens('bites', 0.5);
        if (isBiting) hurts(draft, kind);
        else leads(draft, 0, kind, 0.2);
      }
      draft.need = { need: 'nothing' };
    },
  },
};
