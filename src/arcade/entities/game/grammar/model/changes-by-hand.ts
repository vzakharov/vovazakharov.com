import {
  bodyOf,
  type KindId,
  type Stock,
  stockOf,
  tileOf,
  YOU,
} from '../../design';
import {
  add,
  addBody,
  amendBody,
  amendTile,
  type Change,
  type Draft,
  driven,
  FLOATING,
  hasButton,
  hurts,
  leads,
  plot,
  ROAMING,
  roams,
  roomIn,
  score,
  steer,
  steersBy,
  strike,
  tileIn,
  when,
} from '../lib/draft';
import type { Link } from '../lib/gene';
import {
  isBody,
  isIdle,
  NOTHING_MORE,
  setGoing,
  setHunting,
} from '../lib/moving';

/** Whether what is to be changed is something there are so many of, each good for one time. */
const isDoor = ({ aim, kinds }: Draft, { of, why, into }: Change): boolean =>
  why === 'aim' &&
  into !== 'same' &&
  (aim.want === 'none' || aim.want === 'tally') &&
  kinds[of]?.stock.place !== 'everywhere' &&
  kinds[of]?.role === 'quarry';

/** Has there be as many of `kind` as `stock` says, and stood where it says. */
function stand(draft: Draft, kind: KindId, stock: Stock): void {
  const now = draft.kinds[kind];
  if (now !== undefined) draft.kinds[kind] = { ...now, stock };
}

/** Changes the player makes with their own body and button. */
export const HANDMADE_CHANGES = {
  touch: {
    fits: roams,
    write: (draft, change, rolls) => {
      steer(draft, ROAMING);
      setGoing(draft, change.of, rolls);
      strike(draft, YOU, change);
      leads(draft, YOU, change.of, 1);
      draft.need = NOTHING_MORE;
    },
  },
  enter: {
    fits: (draft, change) => roams(draft) && isDoor(draft, change),
    write: (draft, change, rolls) => {
      steer(draft, ROAMING);
      // Each is a game: a few are plenty.
      stand(
        draft,
        change.of,
        stockOf(rolls.whole('doors', 2, 4), { place: 'far' }),
      );
      if (draft.aim.want === 'tally') draft.aim = { ...draft.aim, count: 3 };
      setGoing(draft, change.of, rolls);
      strike(draft, YOU, change, { cost: () => [{ do: 'enter' }] });
      leads(draft, YOU, change.of, 1);
      draft.need = NOTHING_MORE;
    },
  },
  stomp: {
    fits: (draft, change) =>
      isIdle(draft, change) && steersBy(draft, ['run', 'flap']),
    write: (draft, change, rolls) => {
      steer(draft, ['run', 'flap']);
      driven(draft, change.of, {
        do: rolls.among('way', ['patrol', 'wander'] as const),
      });
      amendBody(draft, change.of, { heavy: rolls.happens('heavy', 0.7) });
      strike(draft, YOU, change, {
        terms: 'above',
        cost: (to) => [{ do: 'fling', to }],
      });
      hurts(draft, change.of);
      leads(draft, YOU, change.of, 1);
      draft.need = NOTHING_MORE;
    },
  },
  ram: {
    fits: (draft, change) =>
      isBody(draft, change) && hasButton(draft) && steersBy(draft, FLOATING),
    write: (draft, change, rolls) => {
      steer(draft, FLOATING);
      draft.deed = { do: 'dash', every: 18, cost: 0 };
      const hunts = rolls.happens('hunts', 0.6);
      if (hunts) setHunting(draft, change.of);
      else setGoing(draft, change.of, rolls);
      strike(draft, YOU, change, { terms: 'dashing' });
      if (!hunts) {
        when(draft, YOU, change.of, 'physics', [{ do: 'fling', to: 'b' }]);
      }
      leads(draft, YOU, change.of, 1);
      draft.need = NOTHING_MORE;
    },
  },
  ambush: {
    fits: (draft, change) => isIdle(draft, change) && roams(draft),
    write: (draft, change) => {
      steer(draft, ['walk', 'float', 'skid', 'glide']);
      driven(draft, change.of, { do: 'patrol' });
      strike(draft, YOU, change, { terms: 'behind' });
      hurts(draft, change.of);
      leads(draft, YOU, change.of, 1);
      draft.need = NOTHING_MORE;
    },
  },
  match: {
    fits: (draft, change) =>
      isBody(draft, change) && hasButton(draft) && steersBy(draft, FLOATING),
    write: (draft, change, rolls) => {
      steer(draft, ['walk', ...FLOATING]);
      draft.deed = { do: 'hue', every: 8, cost: 0 };
      setGoing(draft, change.of, rolls);
      amendBody(draft, change.of, { hued: true });
      amendBody(draft, YOU, { hued: true });
      strike(draft, YOU, change, { terms: 'same-hue' });
      hurts(draft, change.of);
      leads(draft, YOU, change.of, 1);
      draft.need = NOTHING_MORE;
    },
  },
  shoot: {
    fits: (draft) => hasButton(draft) && roomIn(draft) > 1,
    write: (draft, change, rolls) => {
      steer(draft, ['float', 'ship', 'skid', 'rail', 'rim', 'turret', 'walk']);
      const shot = add(
        draft,
        bodyOf({
          role: 'shot',
          drive: { do: 'drift' },
          speed: rolls.whole('speed', 12, 18),
          size: 0.18,
          brittle: true,
          fuse: rolls.whole('fuse', 25, 50),
          stock: stockOf(0),
        }),
      );
      draft.deed = {
        do: 'shoot',
        kind: shot,
        every: rolls.whole('every', 6, 14),
        most: rolls.weighed('most', [
          [1, 1],
          [3, 3],
          [6, 1],
        ]),
        cost: 0,
      };
      if (tileIn(draft, change.of))
        amendTile(draft, change.of, { solid: true });
      strike(draft, shot, change, { cost: (to) => [{ do: 'end', to }] });
      leads(draft, shot, change.of, 1);
      leads(draft, YOU, change.of, 0.2);
      draft.need = NOTHING_MORE;
    },
  },
  oust: {
    fits: (draft, change) =>
      isIdle(draft, change) &&
      change.into === 'end' &&
      draft.aim.want === 'none' &&
      hasButton(draft) &&
      draft.laws.edges === 'wall' &&
      steersBy(draft, FLOATING),
    write: (draft, change, rolls) => {
      steer(draft, FLOATING);
      plot(draft, ['open']);
      draft.laws = { ...draft.laws, edges: 'void' };
      driven(draft, change.of, { do: 'chase', whom: YOU }, 'free');
      draft.deed = rolls.happens('rams', 0.5)
        ? { do: 'dash', every: 16, cost: 0 }
        : {
            do: 'blast',
            reach: rolls.whole('reach', 3, 4),
            every: 26,
            cost: 0,
          };
      const { of, also, why } = change;
      when(draft, YOU, of, why, [{ do: 'fling', to: 'b' }, ...also], 'dashing');
      when(draft, YOU, of, 'peril', [{ do: 'fling', to: 'a' }]);
      leads(draft, YOU, of, 0.3);
      draft.need = NOTHING_MORE;
    },
  },
  twice: {
    fits: (draft, change) =>
      roams(draft) &&
      roomIn(draft) > 2 &&
      change.into !== 'same' &&
      !draft.kinds.some(({ role }) => role === 'tool'),
    write: (draft, change, rolls) => {
      const quarry = draft.kinds[change.of];
      const half =
        quarry?.form === 'tile'
          ? add(
              draft,
              tileOf({
                role: 'changed',
                stock: stockOf(0),
                fades: {
                  after: rolls.whole('after', 90, 200),
                  into: change.of,
                },
              }),
            )
          : addBody(draft, {
              role: 'changed',
              speed: 2.5,
              drive: rolls.happens('flees', 0.5)
                ? { do: 'flee', whom: YOU, within: 4 }
                : { do: 'still' },
              stock: stockOf(0),
            });
      const { of } = change;
      strike(draft, YOU, { ...change, of: half });
      leads(draft, YOU, half, 1);
      steer(draft, ROAMING);
      draft.need = {
        need: 'change',
        of,
        into: half,
        also: [score(10)],
        why: 'means',
      };
    },
  },
} satisfies Record<string, Link<Change>>;
