import {
  type Control,
  isFaller,
  NOTHING,
  type Plan,
  PLANS,
  type Pull,
  stockOf,
  tileOf,
  YOU,
} from '../../design';
import type { TwistGene } from '../config/genes';
import {
  add,
  amendBody,
  type Draft,
  hasButton,
  hurts,
  layable,
  plot,
  roomIn,
  steer,
  steersBy,
} from '../lib/draft';
import type { Extra } from '../lib/gene';

/** The ways of steering that anything pulls at. */
const DRAWN = [
  'ship',
  'skid',
  'run',
  'flap',
  'drop',
] as const satisfies readonly Control[];

/** The plans that nothing shuts whoever falls in, whichever way that is. */
const ROOMY = ['blocks', 'open', 'pillars'] as const satisfies readonly Plan[];

/** Those with the ledges, which lie along whatever slope the place begins with. */
const SLOPING = [...ROOMY, 'ledges'] as const satisfies readonly Plan[];

/** The plans that are as good to be in whichever way is down. */
const TURNABLE = PLANS.filter((plan) => plan !== 'ledges');

/** Whether the edges are still the plain walls they begin as, and nothing counts on them. */
export const isPlain = ({ laws, rival }: Draft): boolean =>
  laws.edges === 'wall' &&
  laws.closing === 0 &&
  laws.fills === NOTHING &&
  rival === null;

/** Whether some of the tiles fall. */
export const hasLoose = ({ kinds }: Draft): boolean =>
  kinds.some((kind) => kind.form === 'tile' && kind.falls);

/** Whether it is said already of something that it falls: a tile, or the player. */
const isLoose = (draft: Draft): boolean =>
  hasLoose(draft) || draft.laws.pull !== 'none';

/**
 * Has everything loose go to `pull`: the tiles where some of them fall, and
 * else the player, who then has to be one that falls.
 */
const lean = (
  pull: Pull | readonly [Pull, Pull],
  plans: readonly Plan[],
  also?: (draft: Draft) => void,
): Extra => ({
  fits: (draft) =>
    draft.laws.pull === 'none' &&
    draft.rival === null &&
    roomIn(draft) > 1 &&
    (hasLoose(draft) || (steersBy(draft, DRAWN) && layable(draft, plans))),
  write: (draft, rolls) => {
    const way = typeof pull === 'string' ? pull : rolls.among('way', pull);
    draft.laws = { ...draft.laws, pull: way };
    if (hasLoose(draft)) return;
    steer(draft, DRAWN);
    plot(draft, plans);
    amendBody(draft, YOU, { heavy: true });
    also?.(draft);
  },
});

/** A place's slope: which way what is loose in it goes, and what turns that. */
export const SLOPE_WRITERS = {
  inward: lean('centre', ['open', 'blocks', 'ledges'], (draft) => {
    draft.sun = add(
      draft,
      tileOf({ role: 'hazard', stock: stockOf(5, { place: 'centre' }) }),
    );
    hurts(draft, draft.sun);
  }),
  outward: lean('out', SLOPING),
  sideways: lean(['left', 'right'], SLOPING),
  homing: {
    fits: (draft) =>
      draft.laws.pull === 'none' &&
      hasLoose(draft) &&
      draft.controls.some((control) => !isFaller(control)) &&
      // Round the player no two cells side by side are a row for long.
      draft.rules.every(({ terms }) => terms !== 'row'),
    write: (draft) => {
      steer(
        draft,
        draft.controls.filter((control) => !isFaller(control)),
      );
      draft.laws = { ...draft.laws, pull: 'player' };
    },
  },
  turning: {
    fits: (draft) =>
      isPlain(draft) &&
      (isLoose(draft)
        ? layable(draft, TURNABLE)
        : steersBy(draft, ['run', 'flap', 'drop']) && layable(draft, ROOMY)),
    write: (draft, rolls) => {
      if (isLoose(draft)) plot(draft, TURNABLE);
      else {
        steer(draft, ['run', 'flap', 'drop']);
        plot(draft, ROOMY);
      }
      const turns = rolls.whole('turns', 220, 400);
      draft.laws = { ...draft.laws, turns };
    },
  },
  flip: {
    fits: (draft) =>
      hasButton(draft) &&
      (isLoose(draft) ||
        (steersBy(draft, ['run', 'drop']) &&
          layable(draft, ['blocks', 'ledges', 'open']))),
    write: (draft) => {
      if (!isLoose(draft)) {
        steer(draft, ['run', 'drop']);
        plot(draft, ['blocks', 'ledges', 'open']);
      }
      draft.deed = { do: 'flip', every: 20, cost: 0 };
    },
  },
} satisfies Partial<Record<TwistGene, Extra>>;
