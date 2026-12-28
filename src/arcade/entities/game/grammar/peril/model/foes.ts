import type { Counted } from '@/kernel/shared/typings';

import type { Rolls } from '@/arcade/shared/rolls';

import {
  type Aim,
  bodyOf,
  type Control,
  type Driven,
  type KindId,
  type Place,
  stockOf,
  tileOf,
  YOU,
} from '../../../design';
import {
  add,
  addBody,
  bodyIn,
  crowd,
  doneTo,
  type Draft,
  driven,
  type Extra,
  hurts,
  isThere,
  pace,
  plot,
  ROAMING,
  roomIn,
  steer,
  steersBy,
  tileIn,
  when,
} from '../../draft';

const SOMEWHERE = [
  ['far', 3],
  ['corners', 2],
  ['edges', 1],
] as const satisfies ReadonlyArray<readonly [Place, number]>;

type FoeParams = Driven & Counted;

/** A creature that goes about as `drive` says and ends the player. */
function foe(
  draft: Draft,
  rolls: Rolls,
  { drive, count, speed }: FoeParams,
): KindId {
  const kind = addBody(draft, {
    role: 'foe',
    drive,
    speed: pace(draft, speed * (0.85 + 0.3 * rolls.share('speed'))),
    stock: stockOf(crowd(draft, count), {
      place: rolls.weighed('place', SOMEWHERE),
      more: 1,
    }),
  });
  draft.foes.push(kind);
  hurts(draft, kind);
  return kind;
}

/** The kind that is best made to shoot: a foe, or what is hunted. */
function gunner(draft: Draft): KindId | undefined {
  return [...draft.foes, ...draft.quarry].find((kind) => {
    const being = draft.kinds[kind];
    return being?.form === 'body' && being.emits === undefined;
  });
}

/** Whether what the player is after lies about to be shared out, and is told by its tiles who has it. */
const isSharedOut = (draft: Draft): boolean => {
  const { aim, quarry, falling } = draft;
  const [of = YOU] = quarry;
  return (
    roomIn(draft) > 2 &&
    falling === null &&
    aim.want === 'none' &&
    quarry.length === 1 &&
    tileIn(draft, of) !== null &&
    tileIn(draft, of)?.stock.place !== 'everywhere'
  );
};

/** The ways of steering that somebody else can go about by just as well. */
const MATCHED = [
  'walk',
  'glide',
  'float',
  'skid',
  'ship',
  'car',
] as const satisfies readonly Control[];

const VIED = new Set<Aim['want']>(['none', 'tally', 'order']);

/** Whether somebody else could come to the aim first, by meeting what it is about. */
const isVied = (draft: Draft): boolean => {
  const { aim, quarry, falling, rival, kinds } = draft;
  const [of = YOU] = quarry;
  return (
    roomIn(draft) > 1 &&
    falling === null &&
    rival === null &&
    VIED.has(aim.want) &&
    quarry.length === 1 &&
    kinds[of]?.stock.place !== 'everywhere' &&
    doneTo(draft, of, 'b') !== null &&
    steersBy(draft, MATCHED)
  );
};

/** Has others go for `of` as the player does, and count what they get as their own. */
function vieFor(draft: Draft, of: KindId, rolls: Rolls): void {
  steer(draft, MATCHED);
  const most = draft.aim.want === 'order' ? 3 : 2;
  const kind = addBody(draft, {
    role: 'foe',
    drive: { do: 'vie', after: of },
    stock: stockOf(rolls.whole('n', 1, most), { place: 'far' }),
  });
  draft.foes.push(kind);
  const does = (doneTo(draft, of, 'b') ?? []).filter(
    (effect) => effect.do === 'end' || effect.do === 'turn',
  );
  when(draft, kind, of, 'peril', [...does, { do: 'tally' }]);
  draft.losses.push({ when: 'beaten', by: kind });
}

/** Creatures that mean the player harm. */
export const FOES = {
  hunters: {
    fits: isThere,
    write: (draft, rolls) => {
      const count = rolls.whole('n', 1, 4);
      foe(draft, rolls, {
        drive: { do: 'chase', whom: YOU },
        count,
        speed: 5 - 0.4 * count,
      });
    },
  },
  patrols: {
    fits: isThere,
    write: (draft, rolls) => {
      foe(draft, rolls, {
        drive: { do: 'patrol' },
        count: rolls.whole('n', 3, 6),
        speed: 4,
      });
    },
  },
  drifters: {
    fits: isThere,
    write: (draft, rolls) => {
      const kind = foe(draft, rolls, {
        drive: { do: 'drift' },
        count: rolls.whole('n', 3, 6),
        speed: 4,
      });
      driven(draft, kind, { do: 'drift' }, 'free');
      const body = bodyIn(draft, kind);
      if (body !== null) body.halfWidth = 0.35 + 0.4 * rolls.share('size');
    },
  },
  splitters: {
    fits: (draft) =>
      roomIn(draft) > 1 &&
      draft.deed?.do === 'shoot' &&
      draft.quarry.some((kind) => bodyIn(draft, kind) !== null),
    write: (draft, rolls) => {
      const [of = YOU] = draft.quarry;
      const shard = add(
        draft,
        bodyOf({
          role: 'hazard',
          drive: { do: 'drift' },
          speed: pace(draft, 5),
          halfWidth: 0.25,
          fuse: rolls.whole('fuse', 60, 150),
          stock: stockOf(0),
        }),
      );
      for (const rule of draft.rules) {
        const isHit = rule.why === 'aim' && [rule.a, rule.b].includes(of);
        if (!isHit) continue;
        const count = rolls.whole('n', 2, 3);
        rule.does = [
          { do: 'bring', kind: shard, count, at: 'here' },
          ...rule.does,
        ];
      }
      hurts(draft, shard);
    },
  },
  shooters: {
    fits: (draft) => isThere(draft) && gunner(draft) !== undefined,
    write: (draft, rolls) => {
      const by = gunner(draft);
      const being = by === undefined ? undefined : draft.kinds[by];
      if (being === undefined) return;
      const bolt = add(
        draft,
        bodyOf({
          role: 'hazard',
          drive: { do: 'drift' },
          speed: pace(draft, rolls.whole('speed', 5, 8)),
          halfWidth: 0.18,
          brittle: true,
          fuse: 90,
          stock: stockOf(0),
        }),
      );
      const every = Math.round(rolls.whole('every', 70, 150) / draft.heat);
      being.emits = { kind: bolt, every, aimed: true };
      hurts(draft, bolt);
    },
  },
  statues: {
    fits: isThere,
    write: (draft, rolls) => {
      foe(draft, rolls, {
        drive: { do: 'statue' },
        count: rolls.whole('n', 3, 6),
        speed: 4,
      });
    },
  },
  stalkers: {
    fits: (draft) => roomIn(draft) > 1 && steersBy(draft, ['walk', 'float']),
    write: (draft, rolls) => {
      steer(draft, ['walk', 'float', 'skid']);
      foe(draft, rolls, {
        drive: { do: 'stalk' },
        count: rolls.whole('n', 1, 3),
        speed: 4.5,
      });
    },
  },
  haunting: {
    fits: isThere,
    write: (draft, rolls) => {
      const ghost = add(
        draft,
        bodyOf({
          role: 'foe',
          drive: { do: 'echo', delay: rolls.whole('delay', 50, 110) },
          ghostly: true,
          stock: stockOf(1, { place: 'far' }),
        }),
      );
      draft.foes.push(ghost);
      hurts(draft, ghost);
    },
  },
  marchers: {
    fits: (draft) =>
      roomIn(draft) > 1 &&
      draft.quarry.length === 1 &&
      draft.quarry.every((kind) => draft.idle.has(kind)) &&
      steersBy(draft, ['rail']),
    write: (draft, rolls) => {
      const [of = YOU] = draft.quarry;
      steer(draft, ['rail']);
      plot(draft, ['open']);
      driven(draft, of, { do: 'march' }, 'free');
      const ranks = bodyIn(draft, of);
      if (ranks !== null) {
        ranks.speed = pace(draft, 2 + rolls.share('speed'));
        const count = crowd(draft, rolls.whole('n', 14, 24));
        ranks.stock = stockOf(count, { place: 'ranks', more: 4 });
      }
      const line = add(
        draft,
        tileOf({ role: 'ward', stock: stockOf(1, { place: 'floor' }) }),
      );
      when(draft, of, line, 'peril', [{ do: 'end', to: 'a' }, { do: 'cost' }]);
    },
  },
  traffic: {
    fits: (draft) =>
      roomIn(draft) > 1 &&
      steersBy(draft, ROAMING) &&
      draft.plans.includes('lanes') &&
      draft.laws.edges === 'wall',
    write: (draft, rolls) => {
      plot(draft, ['lanes']);
      draft.laws = { ...draft.laws, edges: 'tube' };
      const kind = foe(draft, rolls, {
        drive: { do: 'stream', way: 'across' },
        count: rolls.whole('n', 12, 20),
        speed: 4,
      });
      const body = bodyIn(draft, kind);
      if (body !== null) body.stock = { ...body.stock, place: 'lanes' };
    },
  },
  thieves: {
    fits: (draft) =>
      roomIn(draft) > 1 &&
      draft.aim.want === 'tally' &&
      draft.quarry.some((kind) => bodyIn(draft, kind) !== null),
    write: (draft, rolls) => {
      const [of = YOU] = draft.quarry;
      const kind = foe(draft, rolls, {
        drive: { do: 'chase', whom: of },
        count: rolls.whole('n', 1, 2),
        speed: 3,
      });
      when(draft, kind, of, 'peril', [{ do: 'end', to: 'b' }]);
    },
  },
  rivals: {
    fits: (draft) => isSharedOut(draft) || isVied(draft),
    write: (draft, rolls) => {
      const [of = YOU] = draft.quarry;
      if (!isSharedOut(draft)) {
        vieFor(draft, of, rolls);
        return;
      }
      const taken = add(draft, tileOf({ role: 'trail', stock: stockOf(0) }));
      const kind = addBody(draft, {
        role: 'foe',
        drive: { do: 'follow', tile: of },
        speed: pace(draft, 3.5 + 1.5 * rolls.share('speed')),
        stock: stockOf(1, { place: 'far' }),
      });
      draft.foes.push(kind);
      when(draft, kind, of, 'peril', [{ do: 'turn', to: 'b', into: taken }]);
      const all = tileIn(draft, of)?.stock.count ?? 0;
      const than = Math.max(1, Math.floor(all / 2));
      draft.losses.push({ when: 'more', of: taken, than });
    },
  },
} satisfies Record<string, Extra>;
