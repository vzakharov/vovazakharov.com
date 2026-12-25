import type { Rolls } from '@/arcade/shared/rolls';

import {
  bodyOf,
  type Control,
  type Drive,
  type KindId,
  stockOf,
  tileOf,
  YOU,
} from '../../design';
import type { MoveGene } from '../config/genes';
import {
  add,
  amendBody,
  bodyIn,
  type Draft,
  driven,
  FLOATING,
  hasButton,
  hurts,
  isMet,
  layable,
  leads,
  type Need,
  pace,
  plot,
  ROAMING,
  roams,
  roomIn,
  steer,
  steersBy,
  tileIn,
  when,
} from '../lib/draft';
import type { Link } from '../lib/gene';

type Asked = Extract<Need, { need: 'move' }>;

/** Whether every one of them is a body nobody has told what to do. */
const areIdle = (draft: Draft, { of }: Asked): boolean =>
  of.every((kind) => draft.idle.has(kind));

const areBodies = (draft: Draft, { of }: Asked): boolean =>
  of.every((kind) => bodyIn(draft, kind) !== null);

/** Whether none of them ends the player, or has anything else come of meeting them. */
const areMild = (draft: Draft, { of }: Asked): boolean =>
  of.every((kind) => !isMet(draft, kind));

/** Whether it is the ball, which goes on by itself and has only to be turned back. */
const isBall = (draft: Draft, { of }: Asked): boolean =>
  of.length === 1 &&
  of.every(
    (kind) =>
      !draft.idle.has(kind) && bodyIn(draft, kind)?.drive.do === 'drift',
  );

/** Whether it is a ball, or may be made one, as whatever is between two sides may. */
const isBatted = (draft: Draft, asked: Asked): boolean =>
  isBall(draft, asked) || (draft.rival !== null && areIdle(draft, asked));

const nothingMore = (draft: Draft): void => {
  draft.need = { need: 'nothing' };
};

/** Has them all go about in one way, with the player after them or before them. */
function sendOff(
  draft: Draft,
  { of }: Asked,
  drive: Drive,
  after: number,
): void {
  steer(draft, ROAMING);
  for (const kind of of) {
    driven(draft, kind, drive);
    leads(draft, YOU, kind, after);
  }
  nothingMore(draft);
}

/** Has them dawdle, for one that is moved by something else than its own wishes. */
function idleAbout(
  draft: Draft,
  { of }: Asked,
  rolls: Rolls,
  ways: ReadonlyArray<'still' | 'wander' | 'patrol'>,
): void {
  for (const kind of of) {
    if (draft.idle.has(kind)) {
      driven(draft, kind, { do: rolls.among(`way/${String(kind)}`, ways) });
    }
  }
}

/** The plans with room for something to roll. */
const WIDE = ['open', 'pillars', 'blocks', 'halves', 'rooms'] as const;

/** Has the ball turned back by the player, one that nobody has told what to do going on by itself from now on. */
function bats(draft: Draft, ball: KindId): void {
  if (draft.idle.has(ball)) {
    driven(draft, ball, { do: 'drift' }, 'free');
    amendBody(draft, ball, { speed: pace(draft, 9), size: 0.35 });
  }
  when(draft, YOU, ball, 'means', [{ do: 'bounce', to: 'b' }]);
  leads(draft, YOU, ball, 0.5);
}

/** Who can bat a ball from anywhere: over a net, those who jump too. */
const battersOf = ({ rival }: Draft): readonly Control[] => [
  'rim',
  'walk',
  ...FLOATING,
  ...(rival === null ? [] : (['run', 'flap'] as const)),
];

export const MOVE_LINKS: Record<MoveGene, Link<Asked>> = {
  herd: {
    fits: (draft, asked) => areIdle(draft, asked) && roams(draft),
    write: (draft, asked, rolls) => {
      const within = rolls.whole('within', 3, 6);
      sendOff(draft, asked, { do: 'flee', whom: YOU, within }, 0.25);
    },
  },
  lure: {
    fits: (draft, asked) => areIdle(draft, asked) && roams(draft),
    write: (draft, asked) => {
      sendOff(draft, asked, { do: 'chase', whom: YOU }, 0.15);
      for (const kind of asked.of) hurts(draft, kind);
    },
  },
  carry: {
    fits: (draft, asked) =>
      areBodies(draft, asked) &&
      areMild(draft, asked) &&
      !isBall(draft, asked) &&
      roams(draft) &&
      (asked.to !== null || hasButton(draft)),
    write: (draft, asked, rolls) => {
      steer(draft, ROAMING);
      const most = rolls.weighed('most', [
        [1, 3],
        [3, 2],
        [6, 1],
      ]);
      idleAbout(draft, asked, rolls, ['still', 'wander']);
      for (const kind of asked.of) {
        when(draft, YOU, kind, 'means', [{ do: 'take', most }]);
        leads(draft, YOU, kind, 0.4);
      }
      if (asked.to === null) draft.deed = { do: 'drop', every: 10, cost: 0 };
      nothingMore(draft);
    },
  },
  kick: {
    fits: (draft, asked) =>
      areIdle(draft, asked) &&
      areMild(draft, asked) &&
      steersBy(draft, ['walk', ...FLOATING]) &&
      layable(draft, WIDE),
    write: (draft, asked, rolls) => {
      steer(draft, ['walk', ...FLOATING]);
      plot(draft, WIDE);
      for (const kind of asked.of) {
        driven(draft, kind, { do: 'drift' }, 'free');
        amendBody(draft, kind, { speed: 3 + 3 * rolls.share('speed') });
        when(draft, YOU, kind, 'means', [{ do: 'fling', to: 'b' }]);
        leads(draft, YOU, kind, 0.3);
      }
      nothingMore(draft);
    },
  },
  mirror: {
    fits: (draft, asked) =>
      areIdle(draft, asked) && steersBy(draft, ['walk', ...FLOATING]),
    write: (draft, asked, rolls) => {
      steer(draft, ['walk', ...FLOATING]);
      const sign = rolls.happens('opposite', 0.7) ? -1 : 1;
      for (const kind of asked.of) {
        driven(draft, kind, { do: 'mimic', sign });
        amendBody(draft, kind, { speed: 6 });
      }
      draft.plans = draft.plans.filter((plan) => plan !== 'open');
      nothingMore(draft);
    },
  },
  call: {
    fits: (draft, asked) =>
      asked.of.length === 1 &&
      areBodies(draft, asked) &&
      !isBall(draft, asked) &&
      hasButton(draft) &&
      roams(draft),
    write: (draft, asked, rolls) => {
      const [kind = YOU] = asked.of;
      steer(draft, [...ROAMING, 'hand']);
      idleAbout(draft, asked, rolls, ['wander', 'patrol']);
      const reach = rolls.whole('reach', 7, 12);
      draft.deed = { do: 'call', kind, reach, every: 10, cost: 0 };
      leads(draft, YOU, kind, 0.1);
      nothingMore(draft);
    },
  },
  blast: {
    fits: (draft, asked) =>
      areBodies(draft, asked) && hasButton(draft) && roams(draft),
    write: (draft, asked, rolls) => {
      steer(draft, [...ROAMING, 'hand']);
      idleAbout(draft, asked, rolls, ['wander', 'patrol']);
      const reach = rolls.whole('reach', 3, 6);
      draft.deed = { do: 'blast', reach, every: 24, cost: 0 };
      for (const kind of asked.of) leads(draft, YOU, kind, 0.25);
      nothingMore(draft);
    },
  },
  bait: {
    fits: (draft, asked) =>
      areIdle(draft, asked) &&
      hasButton(draft) &&
      roams(draft) &&
      roomIn(draft) > 1,
    write: (draft, asked, rolls) => {
      steer(draft, [...ROAMING, 'hand']);
      const bait = add(
        draft,
        bodyOf({
          role: 'tool',
          size: 0.3,
          fuse: rolls.whole('fuse', 90, 200),
          stock: stockOf(0),
        }),
      );
      draft.deed = {
        do: 'lay',
        kind: bait,
        every: 25,
        most: rolls.whole('most', 1, 2),
        cost: 0,
      };
      for (const kind of asked.of) {
        driven(draft, kind, { do: 'chase', whom: bait });
        when(draft, kind, bait, 'means', [{ do: 'end', to: 'b' }]);
      }
      if (asked.to !== null) leads(draft, bait, asked.to, 0.3);
      nothingMore(draft);
    },
  },
  swap: {
    fits: (draft, asked) =>
      asked.of.length === 1 &&
      areBodies(draft, asked) &&
      areMild(draft, asked) &&
      hasButton(draft) &&
      steersBy(draft, ['walk', ...FLOATING]),
    write: (draft, asked, rolls) => {
      const [kind = YOU] = asked.of;
      steer(draft, ['walk', ...FLOATING]);
      idleAbout(draft, asked, rolls, ['still', 'wander']);
      draft.deed = { do: 'swap', kind, every: 15, cost: 0 };
      nothingMore(draft);
    },
  },
  tilt: {
    fits: (draft, asked) =>
      areIdle(draft, asked) &&
      hasButton(draft) &&
      steersBy(draft, ['tilt']) &&
      !draft.rules.some(({ a }) => a === YOU),
    write: (draft, asked) => {
      steer(draft, ['tilt']);
      for (const kind of asked.of) {
        driven(draft, kind, { do: 'still' }, 'free');
        amendBody(draft, kind, { heavy: true });
      }
      nothingMore(draft);
    },
  },
  serve: {
    fits: (draft, asked) =>
      isBatted(draft, asked) && roomIn(draft) > 1 && steersBy(draft, ['rail']),
    write: (draft, asked) => {
      const [ball = YOU] = asked.of;
      steer(draft, ['rail']);
      bats(draft, ball);
      amendBody(draft, YOU, { size: 0.9 });
      nothingMore(draft);
      // Against a rival it has a place already that it must not get to.
      if (draft.rival !== null) return;
      const gutter = add(
        draft,
        tileOf({ role: 'hazard', stock: stockOf(1, { place: 'floor' }) }),
      );
      when(draft, ball, gutter, 'peril', [
        { do: 'end', to: 'a' },
        { do: 'cost' },
      ]);
    },
  },
  parry: {
    fits: (draft, asked) =>
      isBatted(draft, asked) && steersBy(draft, battersOf(draft)),
    write: (draft, asked) => {
      const [ball = YOU] = asked.of;
      steer(draft, battersOf(draft));
      bats(draft, ball);
      nothingMore(draft);
    },
  },
  orbit: {
    fits: (draft, asked) =>
      areIdle(draft, asked) &&
      asked.to !== null &&
      bodyIn(draft, asked.to) !== null &&
      steersBy(draft, FLOATING),
    write: (draft, asked, rolls) => {
      steer(draft, FLOATING);
      const reach = 1.8 + 1.4 * rolls.share('reach');
      for (const kind of asked.of) {
        driven(draft, kind, { do: 'circle', whom: YOU, reach }, 'free');
        amendBody(draft, kind, { speed: 11, ghostly: true });
      }
      nothingMore(draft);
    },
  },
  shove: {
    fits: (draft, asked) =>
      asked.of.every((kind) => tileIn(draft, kind)?.shoved === true) &&
      steersBy(draft, ['walk']),
    write: (draft, asked) => {
      steer(draft, ['walk']);
      for (const kind of asked.of) leads(draft, YOU, kind, 0.4);
      nothingMore(draft);
    },
  },
  armed: {
    fits: (draft, asked) =>
      areIdle(draft, asked) &&
      asked.of.length === 1 &&
      asked.of.every((kind) => draft.kinds[kind]?.role === 'tool') &&
      roomIn(draft) > 2,
    write: (draft, { of, to: goal }, rolls) => {
      const [tool = YOU] = of;
      const armed = bodyIn(draft, tool);
      if (armed === null) return;
      const { stock } = armed;
      const bare = add(draft, bodyOf({ ...armed, stock }));
      draft.loose.add(bare);
      draft.idle.add(bare);
      amendBody(draft, tool, { stock: stockOf(0) });
      const forge = add(
        draft,
        tileOf({
          role: 'supply',
          stock: stockOf(rolls.whole('n', 1, 3), { place: 'edges' }),
        }),
      );
      when(draft, bare, forge, 'means', [{ do: 'turn', to: 'a', into: tool }]);
      leads(draft, bare, forge, 1);
      const isOnce = rolls.happens('once', 0.6);
      for (const rule of draft.rules) {
        const isUse = rule.a === tool && rule.why !== 'peril';
        const isSpent = rule.does.some(
          (effect) => effect.do === 'end' && effect.to === 'a',
        );
        if (!isUse || !isOnce || isSpent) continue;
        rule.does = [...rule.does, { do: 'turn', to: 'a', into: bare }];
      }
      const both: KindId[] = [bare, tool];
      draft.need = { need: 'move', of: both, to: goal };
    },
  },
};
