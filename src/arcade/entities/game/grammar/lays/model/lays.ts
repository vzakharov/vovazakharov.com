import { NOTHING } from '../../../design';
import {
  amendTile,
  type Draft,
  hurts,
  layable,
  leads,
  type Link,
  type Need,
  plot,
  spare,
  steer,
  steersBy,
  tileIn,
} from '../../draft';
import { PLANS_FOR } from '../../finish';
import type { LayGene } from '../../genes';
import { shapesOf } from '../lib/shapes';

type Asked = Extract<Need, { need: 'lay' }>;

const isSolid = (draft: Draft, { of }: Asked): boolean =>
  tileIn(draft, of)?.solid === true;

const isFire = (draft: Draft, { of }: Asked): boolean =>
  tileIn(draft, of)?.role === 'hazard';

/** Whether full rows stay where they are, and shut in for good what is below them. */
const isPaved = (draft: Draft): boolean =>
  draft.rules.some(
    ({ b, terms, does }) =>
      terms === 'row' &&
      tileIn(draft, b) !== null &&
      does.some((effect) => effect.do === 'turn'),
  );

/**
 * Whether what is laid would fill a well up for good, or win by falling: a
 * fire that leaves something behind, or one in a heap that only has to be
 * kept down.
 */
const isClogging = (draft: Draft, asked: Asked): boolean =>
  isFire(draft, asked) &&
  (draft.aim.want === 'band' ||
    tileIn(draft, asked.of)?.fades?.into !== NOTHING);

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
      draft.deed = { do: 'lay', kind: of, lull: every, most: 200, spends: 0 };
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
      draft.deed = { do: 'build', kind: of, lull: 6, spends: 0 };
      // What is penned bites back now and then.
      for (const kind of draft.quarry) {
        const isBiting = isSolid(draft, asked) && rolls.happens('bites', 0.5);
        if (isBiting) hurts(draft, kind);
        else leads(draft, 0, kind, 0.2);
      }
      draft.need = { need: 'nothing' };
    },
  },
  drop: {
    fits: (draft, asked) =>
      draft.deed === null &&
      steersBy(draft, ['drop']) &&
      // What only has to be laid is laid by whoever cannot help falling.
      !['many', 'joined'].includes(draft.aim.want) &&
      !isPaved(draft) &&
      !isClogging(draft, asked) &&
      layable(draft, PLANS_FOR.drop),
    write: (draft, asked, rolls) => {
      const { of } = asked;
      steer(draft, ['drop']);
      const { shapes, cells } = shapesOf(rolls);
      draft.falling = { of, shapes };
      // A row needs a well with nothing standing in it.
      const isRowed = draft.rules.some(({ terms }) => terms === 'row');
      if (isRowed) plot(draft, ['open']);
      // Wide enough for two of them side by side, and twice as high.
      const inside = cells + rolls.whole('wide', 4, 6);
      const tall = Math.round(inside * 1.6) + 2;
      draft.board = { ...draft.board, wide: inside + 2, tall };
      if (!isFire(draft, asked)) amendTile(draft, of, { solid: true });
      for (const kind of draft.quarry) {
        const quarry = tileIn(draft, kind);
        if (quarry === null) {
          // Whoever is to be buried may be landed on.
          spare(draft, kind);
          continue;
        }
        if (quarry.stock.count === 0) continue;
        const stock = { ...quarry.stock, place: 'heap' as const };
        amendTile(draft, kind, { solid: true, stock });
      }
      draft.need = { need: 'nothing' };
    },
  },
};
