import {
  type Control,
  type Effect,
  type KindId,
  NOTHING,
  type Plan,
  stockOf,
  tileOf,
  YOU,
} from '../../design';
import type { TwistGene } from '../config/genes';
import {
  add,
  amendBody,
  bodyIn,
  type Draft,
  FLOATING,
  hasButton,
  hurts,
  isMet,
  isThere,
  layable,
  plot,
  ROAMING,
  roams,
  roomIn,
  steer,
  steersBy,
  when,
} from '../lib/draft';
import type { Extra } from '../lib/gene';

/** The plans that go on past the edges of the board as if there were none. */
const BORDERLESS = [
  'open',
  'pillars',
  'blocks',
  'caves',
  'rooms',
] as const satisfies readonly Plan[];

/** The ways of steering that know of the edges only what the place says of them. */
const LOOSE = [
  ...ROAMING,
  'turret',
  'tilt',
  'hand',
] as const satisfies readonly Control[];

/** Whether the edges are still the plain walls they begin as, and nothing counts on them. */
const isPlain = ({ laws, rival }: Draft): boolean =>
  laws.edges === 'wall' &&
  laws.closing === 0 &&
  laws.fills === NOTHING &&
  rival === null;

const isUntimed = ({ aim }: Draft): boolean =>
  aim.want !== 'last' && aim.want !== 'band';

/** The first of the foes that ends the player, if one does. */
const ender = (draft: Draft): number | undefined =>
  draft.foes.find((kind) => bodyIn(draft, kind) !== null && isMet(draft, kind));

/** Lets what leaves the board come in again, the plain way or upside down. */
const rounded = (edges: 'wrap' | 'twist'): Extra => ({
  fits: (draft) =>
    isPlain(draft) && steersBy(draft, LOOSE) && layable(draft, BORDERLESS),
  write: (draft) => {
    steer(draft, LOOSE);
    plot(draft, BORDERLESS);
    draft.laws = { ...draft.laws, edges };
  },
});

/** The plans that hold heavy things up, until they are dug out or pushed off. */
const LADEN = [
  'solid',
  'caves',
  'blocks',
  'ledges',
] as const satisfies readonly Plan[];

/** The kinds of bodies there are for something heavy to come down on. */
const underfoot = ({ kinds }: Draft): KindId[] =>
  kinds.flatMap((kind, id) =>
    kind.form === 'body' && id !== YOU && !kind.brittle ? [id] : [],
  );

/** Has `bag` do to `kind` what the aim wants done to it, or, where that is no harm, end it for now. */
function crushes(draft: Draft, bag: KindId, kind: KindId): void {
  const { rules, kinds, quarry } = draft;
  const wanted = rules.find(
    ({ a, b, why, terms }) =>
      why === 'aim' &&
      terms !== 'row' &&
      (a === kind ? b !== kind && kinds[b]?.role !== 'place' : b === kind),
  );
  if (wanted === undefined) {
    const stock = bodyIn(draft, kind)?.stock;
    if (stock !== undefined && quarry.includes(kind)) {
      const again = Math.max(stock.again, 40);
      amendBody(draft, kind, { stock: { ...stock, again } });
    }
    when(draft, kind, bag, 'means', [{ do: 'end', to: 'a' }]);
    return;
  }
  const its = wanted.a === kind ? 'a' : 'b';
  const does = wanted.does.flatMap((effect): Effect[] => {
    if (!('to' in effect)) return [effect];
    return effect.to === its ? [{ ...effect, to: 'a' }] : [];
  });
  when(draft, kind, bag, 'means', does);
}

export const TWIST_WRITERS: Record<TwistGene, Extra> = {
  wrap: rounded('wrap'),
  twist: rounded('twist'),
  void: {
    fits: (draft) =>
      isPlain(draft) &&
      steersBy(draft, FLOATING) &&
      layable(draft, ['open', 'pillars']) &&
      draft.kinds.every(
        (kind) => kind.form === 'tile' || kind.drive.do !== 'drift',
      ),
    write: (draft) => {
      steer(draft, FLOATING);
      plot(draft, ['open', 'pillars']);
      draft.laws = { ...draft.laws, edges: 'void' };
    },
  },
  dark: {
    fits: isThere,
    write: (draft, rolls) => {
      draft.laws = { ...draft.laws, dark: rolls.whole('dark', 4, 6) };
    },
  },
  yours: {
    fits: (draft) => isUntimed(draft) && isThere(draft),
    write: (draft) => {
      draft.laws = { ...draft.laws, time: 'yours' };
    },
  },
  beat: {
    fits: (draft) =>
      draft.laws.time === 'flows' &&
      steersBy(draft, ['walk', 'glide']) &&
      draft.kinds.every(
        (kind, id) =>
          kind.form === 'tile' ||
          id === YOU ||
          kind.brittle ||
          kind.gait === 'cells' ||
          draft.loose.has(id),
      ),
    write: (draft) => {
      steer(draft, ['walk', 'glide']);
      draft.laws = { ...draft.laws, time: 'beat' };
    },
  },
  turning: {
    fits: (draft) =>
      steersBy(draft, ['run', 'flap']) &&
      layable(draft, ['blocks', 'open', 'pillars']) &&
      isPlain(draft),
    write: (draft, rolls) => {
      steer(draft, ['run', 'flap']);
      plot(draft, ['blocks', 'open', 'pillars']);
      const turns = rolls.whole('turns', 220, 400);
      draft.laws = { ...draft.laws, turns };
    },
  },
  inward: {
    fits: (draft) =>
      roomIn(draft) > 1 &&
      steersBy(draft, ['ship', 'skid']) &&
      layable(draft, ['open']),
    write: (draft) => {
      steer(draft, ['ship', 'skid']);
      plot(draft, ['open']);
      draft.laws = { ...draft.laws, pull: 'centre' };
      amendBody(draft, YOU, { heavy: true });
      const sun = add(
        draft,
        tileOf({ role: 'hazard', stock: stockOf(5, { place: 'centre' }) }),
      );
      hurts(draft, sun);
    },
  },
  power: {
    fits: (draft) =>
      roomIn(draft) > 1 && roams(draft) && ender(draft) !== undefined,
    write: (draft, rolls) => {
      steer(draft, ROAMING);
      const pill = add(
        draft,
        tileOf({
          role: 'supply',
          stock: stockOf(rolls.whole('n', 2, 4), { place: 'corners' }),
        }),
      );
      when(draft, YOU, pill, 'twist', [
        { do: 'end', to: 'b' },
        { do: 'scare', ticks: rolls.whole('ticks', 120, 200) },
        { do: 'score', points: 20 },
      ]);
    },
  },
  brood: {
    fits: (draft) =>
      ender(draft) !== undefined &&
      (draft.aim.want === 'tally' ||
        draft.quarry.some((kind) => bodyIn(draft, kind) !== null)),
    write: (draft) => {
      const kind = ender(draft);
      if (kind === undefined) return;
      for (const rule of draft.rules) {
        if (rule.why !== 'aim' || rule.terms === 'other-hue') continue;
        rule.does = [...rule.does, { do: 'bring', kind, count: 1, at: 'far' }];
      }
    },
  },
  gates: {
    fits: (draft) =>
      roomIn(draft) > 1 &&
      isThere(draft) &&
      layable(draft, ['open', 'pillars', 'halves']),
    write: (draft, rolls) => {
      plot(draft, ['open', 'pillars', 'halves']);
      add(
        draft,
        tileOf({
          role: 'ground',
          solid: true,
          blinks: rolls.whole('blinks', 45, 90),
          stock: stockOf(rolls.whole('n', 14, 26)),
        }),
      );
    },
  },
  warps: {
    fits: (draft) => roomIn(draft) > 1 && roams(draft),
    write: (draft, rolls) => {
      steer(draft, ROAMING);
      const warp = add(
        draft,
        tileOf({
          role: 'place',
          stock: stockOf(rolls.whole('n', 2, 5), { place: 'edges' }),
        }),
      );
      when(draft, YOU, warp, 'twist', [{ do: 'warp', to: 'a' }]);
    },
  },
  dash: {
    fits: (draft) => hasButton(draft) && steersBy(draft, FLOATING),
    write: (draft) => {
      steer(draft, FLOATING);
      draft.deed = { do: 'dash', every: 20, cost: 0 };
    },
  },
  hush: {
    fits: (draft) => hasButton(draft) && draft.meter === null && isThere(draft),
    write: (draft) => {
      draft.deed = { do: 'hush', every: 1, cost: 1 };
      // It fills again by itself, a third as fast as it is spent.
      draft.meter = { full: 90, drains: -10 };
    },
  },
  blink: {
    fits: (draft) => hasButton(draft) && steersBy(draft, ['walk', ...FLOATING]),
    write: (draft, rolls) => {
      steer(draft, ['walk', ...FLOATING]);
      const reach = rolls.whole('reach', 3, 5);
      draft.deed = { do: 'blink', reach, every: 25, cost: 0 };
    },
  },
  flip: {
    fits: (draft) =>
      hasButton(draft) &&
      steersBy(draft, ['run']) &&
      layable(draft, ['blocks', 'ledges', 'open']),
    write: (draft) => {
      steer(draft, ['run']);
      plot(draft, ['blocks', 'ledges', 'open']);
      draft.deed = { do: 'flip', every: 20, cost: 0 };
    },
  },
  bags: {
    fits: (draft) =>
      roomIn(draft) > 1 &&
      steersBy(draft, ['walk', 'run', 'flap']) &&
      layable(draft, LADEN) &&
      draft.kinds.every((kind) => kind.form === 'body' || !kind.falls),
    write: (draft, rolls) => {
      steer(draft, ['walk', 'run', 'flap']);
      plot(draft, LADEN);
      const bodies = underfoot(draft);
      const bag = add(
        draft,
        tileOf({
          role: 'hazard',
          solid: true,
          falls: true,
          hangs: rolls.whole('hangs', 12, 30),
          shoved: true,
          stock: stockOf(rolls.whole('n', 7, 14), { more: 1 }),
        }),
      );
      for (const kind of bodies) crushes(draft, bag, kind);
      hurts(draft, bag);
    },
  },
};
