import {
  bodyOf,
  type KindId,
  NOTHING,
  type Plan,
  stockOf,
  tileOf,
  YOU,
} from '../../design';
import {
  add,
  addBody,
  amendBody,
  amendTile,
  bodyIn,
  type Change,
  crowd,
  type Draft,
  driven,
  hasButton,
  hurts,
  layable,
  leads,
  plot,
  ROAMING,
  roams,
  roomIn,
  steer,
  steersBy,
  strike,
  tileIn,
  when,
} from '../lib/draft';
import type { Link } from '../lib/gene';
import {
  isIdle,
  isMobile,
  NOTHING_MORE,
  setGoing,
  setHunting,
} from '../lib/moving';
import { laidTile } from '../lib/quarry';

/** Whether the tile `kind` lies thick enough for something thrown at random to find it. */
function isMany(draft: Draft, kind: KindId): boolean {
  const stock = tileIn(draft, kind)?.stock;
  return (
    stock !== undefined && (stock.count > 6 || stock.place === 'everywhere')
  );
}

/** The plans with rows long enough to be worth filling. */
const ROWED = [
  'open',
  'pillars',
  'blocks',
  'rooms',
  'halves',
  'ledges',
  'maze',
  'caves',
  'rings',
] as const satisfies readonly Plan[];

/** Changes the player can only arrange for. */
export const ARRANGED_CHANGES = {
  mine: {
    fits: (draft, change) =>
      isMobile(draft, change) &&
      hasButton(draft) &&
      roams(draft) &&
      roomIn(draft) > 1,
    write: (draft, change, rolls) => {
      steer(draft, ROAMING);
      const mine = add(
        draft,
        bodyOf({
          role: 'tool',
          size: 0.4,
          fuse: rolls.whole('fuse', 90, 240),
          stock: stockOf(0),
        }),
      );
      draft.deed = {
        do: 'lay',
        kind: mine,
        every: 20,
        most: rolls.whole('most', 1, 4),
        cost: 0,
      };
      if (rolls.happens('hunts', 0.7)) setHunting(draft, change.of);
      else setGoing(draft, change.of, rolls);
      strike(draft, mine, change, {
        cost: (to) => (rolls.happens('spent', 0.6) ? [{ do: 'end', to }] : []),
      });
      leads(draft, mine, change.of, 1);
      leads(draft, YOU, change.of, 0.2);
      draft.need = NOTHING_MORE;
    },
  },
  ball: {
    fits: (draft, change) =>
      roomIn(draft) > 1 &&
      draft.board.wide > 18 &&
      (isIdle(draft, change) || isMany(draft, change.of)),
    write: (draft, change, rolls) => {
      const isTile = tileIn(draft, change.of) !== null;
      if (isTile) amendTile(draft, change.of, { solid: true });
      const ball = add(
        draft,
        bodyOf({
          role: 'tool',
          drive: { do: 'drift' },
          speed: rolls.whole('speed', 8, 11),
          size: 0.3,
          stock: stockOf(rolls.happens('two', 0.25) ? 2 : 1, {
            place: 'centre',
            again: 45,
          }),
        }),
      );
      strike(draft, ball, change, {
        cost: (to) => (isTile ? [] : [{ do: 'bounce', to }]),
      });
      leads(draft, ball, change.of, 1);
      plot(draft, ['open', 'pillars', 'blocks']);
      draft.need = { need: 'move', of: [ball], to: change.of };
    },
  },
  agent: {
    fits: (draft) => roomIn(draft) > 1,
    write: (draft, change, rolls) => {
      const tool = addBody(draft, {
        role: 'tool',
        speed: 4 + 2 * rolls.share('speed'),
        stock: stockOf(rolls.whole('n', 1, 3), { place: 'near', again: 60 }),
      });
      const isSpent = rolls.happens('spent', 0.2);
      strike(draft, tool, change, {
        cost: (to) => (isSpent ? [{ do: 'end', to }] : []),
      });
      setGoing(draft, change.of, rolls);
      leads(draft, tool, change.of, 1);
      draft.need = { need: 'move', of: [tool], to: change.of };
    },
  },
  boulder: {
    fits: (draft, change) =>
      isIdle(draft, change) &&
      steersBy(draft, ['walk']) &&
      layable(draft, ['solid']) &&
      roomIn(draft) > 1,
    write: (draft, change, rolls) => {
      steer(draft, ['walk']);
      plot(draft, ['solid']);
      const rock = add(
        draft,
        tileOf({
          role: 'tool',
          solid: true,
          falls: true,
          shoved: rolls.happens('shoved', 0.5),
          stock: stockOf(rolls.whole('n', 14, 24)),
        }),
      );
      // They come through the ground, slowly, and so can be led under a rock.
      driven(draft, change.of, { do: 'chase', whom: YOU }, 'cells');
      amendBody(draft, change.of, {
        ghostly: true,
        speed: 2 + rolls.share('speed'),
      });
      strike(draft, rock, change);
      hurts(draft, change.of);
      hurts(draft, rock);
      leads(draft, change.of, rock, 0.6);
      draft.need = NOTHING_MORE;
    },
  },
  collide: {
    fits: (draft, change) =>
      isIdle(draft, change) &&
      change.into === 'end' &&
      roams(draft) &&
      roomIn(draft) > 1,
    write: (draft, change, rolls) => {
      steer(draft, ROAMING);
      driven(draft, change.of, { do: 'chase', whom: YOU });
      const wreck = add(
        draft,
        // It burns out, or whoever stood still would be walled in by wrecks.
        tileOf({
          role: 'hazard',
          stock: stockOf(0),
          fades: { after: rolls.whole('burns', 90, 180), into: NOTHING },
        }),
      );
      when(draft, change.of, change.of, change.why, [
        { do: 'end', to: 'a' },
        { do: 'turn', to: 'b', into: wreck },
        ...change.also,
      ]);
      strike(draft, wreck, { ...change, why: 'means' });
      hurts(draft, change.of);
      hurts(draft, wreck);
      amendBody(draft, change.of, {
        size: 0.3,
        stock: stockOf(crowd(draft, rolls.whole('n', 7, 12)), {
          place: 'edges',
          more: 2,
        }),
      });
      // With lives to spare, standing still until they have met would do.
      draft.lives = 1;
      leads(draft, change.of, change.of, 0.8);
      leads(draft, change.of, wreck, 0.8);
      draft.need = NOTHING_MORE;
    },
  },
  pit: {
    fits: (draft, change) => isIdle(draft, change) && roomIn(draft) > 1,
    write: (draft, change, rolls) => {
      const hole = add(
        draft,
        tileOf({
          role: 'place',
          stock: stockOf(rolls.whole('n', 2, 6)),
        }),
      );
      strike(draft, hole, change);
      leads(draft, change.of, hole, 1);
      if (rolls.happens('deep', 0.6)) hurts(draft, hole);
      draft.need = { need: 'move', of: [change.of], to: hole };
    },
  },
  kindle: {
    fits: (draft, change) =>
      tileIn(draft, change.of) !== null &&
      draft.aim.want !== 'tally' &&
      change.into !== 'same' &&
      change.why === 'aim' &&
      // Two tiles that meet have no effects, so what burns feeds no meter.
      !change.also.some((effect) => effect.do === 'meter') &&
      roomIn(draft) > 1,
    write: (draft, change, rolls) => {
      const fire = add(
        draft,
        tileOf({
          role: 'hazard',
          stock: stockOf(0),
          fades: {
            after: 72,
            into: typeof change.into === 'number' ? change.into : NOTHING,
          },
        }),
      );
      // Near the chance at which a fire neither dies at once nor takes it all.
      draft.reactions.push({
        a: fire,
        b: change.of,
        into: [fire, fire],
        chance: 0.045 + 0.035 * rolls.share('chance'),
        why: 'means',
      });
      if (rolls.happens('burns', 0.7)) hurts(draft, fire);
      leads(draft, fire, change.of, 1);
      draft.need = { need: 'lay', of: fire };
    },
  },
  row: {
    fits: (draft, change) =>
      roomIn(draft) > 1 &&
      // A floor that only changes would have every row full from the start.
      (change.into === 'end' ||
        tileIn(draft, change.of)?.stock.place !== 'everywhere') &&
      layable(draft, ROWED),
    write: (draft, change, rolls) => {
      const { of } = change;
      plot(draft, ROWED);
      const { wide, tall } = draft.board;
      draft.board = {
        ...draft.board,
        wide: Math.min(wide, rolls.whole('wide', 12, 16)),
        tall: Math.min(tall, rolls.whole('tall', 11, 14)),
      };
      if (tileIn(draft, of)?.stock.place === 'everywhere') {
        amendTile(draft, of, { stock: stockOf(rolls.whole('count', 10, 18)) });
      }
      const laid = laidTile(draft);
      strike(draft, laid, change, { terms: 'row' });
      const isBody = bodyIn(draft, of) !== null;
      if (isBody && rolls.happens('hunts', 0.4)) setHunting(draft, of);
      else setGoing(draft, of, rolls);
      draft.need = { need: 'lay', of: laid };
    },
  },
} satisfies Record<string, Link<Change>>;
