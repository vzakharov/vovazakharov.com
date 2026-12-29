import {
  type Control,
  isVast,
  type KindId,
  type Plan,
  stockOf,
  tileOf,
  YOU,
} from '../../../design';
import {
  add,
  bodyIn,
  comesBack,
  doneTo,
  type Draft,
  type Extra,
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
} from '../../draft';
import type { TwistGene } from '../../gene';
import { hasLoose, isPlain, SLOPE_WRITERS } from './slopes';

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
  const wanted = doneTo(draft, kind, 'a');
  if (wanted === null) {
    // The aim has other plans for its quarry than to have it crushed.
    const isMissed = draft.quarry.includes(kind);
    if (isMissed) comesBack(draft, kind);
    const why = isMissed ? 'peril' : 'means';
    when(draft, kind, bag, why, [{ do: 'end', to: 'a' }]);
    return;
  }
  when(draft, kind, bag, 'means', wanted);
}

/** The aims that are as good over a long way: of things to get to, or to get away from. */
const FAR_REACHING = new Set(['none', 'tally', 'order', 'last']);

/** The ways of steering that take the player all over a board they see only a part of. */
const TRAVELLING = ROAMING.filter((control) => control !== 'swing');

/** The plans there is more of the farther one goes. */
const SPREADING = [
  'open',
  'pillars',
  'maze',
  'rooms',
  'caves',
  'ledges',
  'blocks',
  'rings',
  'loop',
] as const satisfies readonly Plan[];

/**
 * Has the board be so many times its own size, across and down. A small one may
 * be asked it of twice, and is then as many times each way as the larger ask:
 * the two multiplied would be more cells than a world holds.
 */
const extended = (across: number, down: number): Extra => ({
  fits: (draft) =>
    isPlain(draft) &&
    draft.laws.pull === 'none' &&
    !hasLoose(draft) &&
    !isVast(draft.board) &&
    FAR_REACHING.has(draft.aim.want) &&
    draft.kinds.every(({ stock }) => stock.place !== 'everywhere') &&
    steersBy(draft, TRAVELLING) &&
    layable(draft, SPREADING),
  write: (draft) => {
    steer(draft, TRAVELLING);
    plot(draft, SPREADING);
    const { wide, tall } = draft.board;
    const [wider, taller] = draft.stretch;
    const [most, deepest] = [Math.max(wider, across), Math.max(taller, down)];
    draft.stretch = [most, deepest];
    draft.board = {
      ...draft.board,
      wide: (wide / wider) * most,
      tall: (tall / taller) * deepest,
    };
    for (const [id, kind] of draft.kinds.entries()) {
      const { stock } = kind;
      // One on every third cell would be hundreds of them.
      const place = stock.place === 'lattice' ? 'scattered' : stock.place;
      const more = draft.foes.includes(id) ? 2 : 1;
      const count = Math.min(24, stock.count * more);
      draft.kinds[id] = { ...kind, stock: { ...stock, place, count } };
    }
  },
});

export const TWIST_WRITERS: Record<TwistGene, Extra> = {
  ...SLOPE_WRITERS,
  vast: extended(2, 2),
  long: extended(4, 1),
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
    // Whoever has the other side to watch, and a ball, has to see them.
    fits: (draft) => isThere(draft) && draft.rival === null,
    write: (draft, rolls) => {
      draft.laws = { ...draft.laws, litWithin: rolls.whole('dark', 4, 6) };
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
      draft.deed = { do: 'dash', lull: 20, spends: 0 };
    },
  },
  hush: {
    fits: (draft) => hasButton(draft) && draft.meter === null && isThere(draft),
    write: (draft) => {
      draft.deed = { do: 'hush', lull: 1, spends: 1 };
      // It fills again by itself, a third as fast as it is spent.
      draft.meter = { full: 90, drains: -10 };
    },
  },
  blink: {
    fits: (draft) => hasButton(draft) && steersBy(draft, ['walk', ...FLOATING]),
    write: (draft, rolls) => {
      steer(draft, ['walk', ...FLOATING]);
      const reach = rolls.whole('reach', 3, 5);
      draft.deed = { do: 'blink', reach, lull: 25, spends: 0 };
    },
  },
  bags: {
    fits: (draft) =>
      roomIn(draft) > 1 &&
      steersBy(draft, ['walk', 'run', 'flap']) &&
      layable(draft, LADEN) &&
      !hasLoose(draft),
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
