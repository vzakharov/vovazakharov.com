import { bodyOf, NOTHING, stockOf, tileOf, YOU } from '../../design';
import {
  add,
  addBody,
  amendBody,
  bodyIn,
  crowd,
  type Draft,
  hurts,
  isMet,
  isThere,
  leads,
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
import type { Extra } from '../lib/gene';

/** Whether the player goes all over the board, and there is room to put something in their way. */
const isHaunt = (draft: Draft): boolean => roomIn(draft) > 1 && roams(draft);

/** What harms without meaning to, or harms the work rather than the player. */
export const DANGERS = {
  undoers: {
    fits: (draft) => {
      const { changed } = draft;
      const isTile = changed !== null && tileIn(draft, changed) !== null;
      return isTile && roomIn(draft) > 1;
    },
    write: (draft, rolls) => {
      const [quarry = NOTHING] = draft.quarry;
      const changed = draft.changed ?? NOTHING;
      const isGrown = draft.aim.want === 'many' || draft.aim.want === 'joined';
      const kind = addBody(draft, {
        role: 'foe',
        drive: rolls.happens('knows', 0.5)
          ? { do: 'follow', tile: changed }
          : { do: 'wander' },
        speed: pace(draft, 3),
        stock: stockOf(crowd(draft, rolls.whole('n', 1, 3)), {
          place: 'far',
          more: 1,
        }),
      });
      draft.foes.push(kind);
      when(draft, kind, changed, 'peril', [
        isGrown
          ? { do: 'end', to: 'b' }
          : { do: 'turn', to: 'b', into: quarry },
      ]);
      if (steersBy(draft, ROAMING) && rolls.happens('hurts', 0.5)) {
        hurts(draft, kind);
      }
    },
  },
  weeds: {
    fits: (draft) =>
      isHaunt(draft) &&
      draft.laws.trail === NOTHING &&
      !['last', 'cover', 'joined', 'penned'].includes(draft.aim.want),
    write: (draft, rolls) => {
      const weed = add(
        draft,
        tileOf({
          role: 'hazard',
          stock: stockOf(3, { place: 'far', more: 1 }),
          spreads: {
            every: Math.round(rolls.whole('every', 90, 180) / draft.heat),
            chance: 0.6,
            over: NOTHING,
          },
        }),
      );
      hurts(draft, weed);
      if (draft.deed?.do !== 'shoot') return;
      when(draft, draft.deed.kind, weed, 'means', [
        { do: 'end', to: 'b' },
        { do: 'end', to: 'a' },
      ]);
    },
  },
  wake: {
    fits: (draft) =>
      roomIn(draft) > 1 &&
      draft.laws.trail === NOTHING &&
      steersBy(draft, ['walk', 'glide']) &&
      tileIn(draft, draft.quarry[0] ?? YOU)?.stock.place !== 'everywhere',
    write: (draft, rolls) => {
      steer(draft, ['walk', 'glide']);
      const wake = add(
        draft,
        tileOf({
          role: 'trail',
          stock: stockOf(0),
          fades: { after: rolls.whole('after', 90, 500), into: NOTHING },
        }),
      );
      draft.laws = { ...draft.laws, trail: wake };
      hurts(draft, wake);
    },
  },
  tail: {
    fits: (draft) =>
      steersBy(draft, ['glide']) &&
      draft.quarry.some((kind) => isMet(draft, kind)),
    write: (draft, rolls) => {
      steer(draft, ['glide']);
      draft.laws = { ...draft.laws, tail: rolls.whole('tail', 2, 4) };
      for (const rule of draft.rules) {
        const isMeal = rule.a === YOU && draft.quarry.includes(rule.b);
        const isEnd = rule.does.some(
          (effect) => effect.do === 'end' && effect.to === 'a',
        );
        if (isMeal && !isEnd) rule.does = [...rule.does, { do: 'grow' }];
      }
    },
  },
  closing: {
    fits: (draft) =>
      isHaunt(draft) &&
      draft.laws.fills === NOTHING &&
      draft.laws.edges === 'wall' &&
      draft.board.wide > 18,
    write: (draft, rolls) => {
      const closing = Math.round(rolls.whole('every', 200, 360) / draft.heat);
      draft.laws = { ...draft.laws, closing };
      plot(draft, ['open', 'pillars', 'blocks', 'caves', 'rings']);
    },
  },
  rain: {
    fits: (draft) => isThere(draft) && draft.laws.edges !== 'void',
    write: (draft, rolls) => {
      const drop = add(
        draft,
        bodyOf({
          role: 'hazard',
          drive: { do: 'stream', way: 'down' },
          speed: pace(draft, rolls.whole('speed', 4, 7)),
          size: 0.3,
          brittle: true,
          stock: stockOf(crowd(draft, rolls.whole('n', 3, 7)), {
            place: 'top',
            again: 10,
            more: 1,
          }),
        }),
      );
      plot(draft, ['open', 'ledges', 'pillars', 'blocks']);
      hurts(draft, drop);
    },
  },
  starving: {
    fits: (draft) =>
      isHaunt(draft) && draft.meter === null && draft.deed?.do !== 'hush',
    write: (draft, rolls) => {
      const supply = add(
        draft,
        tileOf({
          role: 'supply',
          stock: stockOf(rolls.whole('n', 1, 3), { place: 'far', again: 40 }),
        }),
      );
      steer(draft, ROAMING);
      draft.meter = { full: 100, drains: 4 * draft.heat };
      draft.losses.push({ when: 'empty' });
      when(draft, YOU, supply, 'peril', [
        { do: 'end', to: 'b' },
        { do: 'meter', by: 35 },
      ]);
      draft.leads.push({ a: YOU, b: supply, weight: 0.3 });
      if (draft.deed !== null && rolls.happens('fuels', 0.5)) {
        draft.deed = { ...draft.deed, cost: draft.deed.every > 14 ? 4 : 2 };
      }
    },
  },
  traps: {
    fits: isHaunt,
    write: (draft, rolls) => {
      const isGate = rolls.happens('gate', 0.4);
      const trap = add(
        draft,
        tileOf({
          role: 'hazard',
          stock: stockOf(crowd(draft, rolls.whole('n', 6, 14)), {
            place: 'far',
            more: 2,
          }),
          fades: undefined,
        }),
      );
      hurts(draft, trap);
      const tile = tileIn(draft, trap);
      if (isGate && tile !== null) tile.stock.place = 'lattice';
    },
  },
  holes: {
    fits: (draft) =>
      roomIn(draft) > 1 &&
      draft.aim.want !== 'none' &&
      draft.quarry.some((kind) => bodyIn(draft, kind)?.drive.do !== 'still') &&
      draft.quarry.every(
        (kind) => bodyIn(draft, kind) !== null && !draft.idle.has(kind),
      ),
    write: (draft, rolls) => {
      const hole = add(
        draft,
        tileOf({
          role: 'hazard',
          stock: stockOf(crowd(draft, rolls.whole('n', 3, 7)), {
            place: 'scattered',
            more: 1,
          }),
        }),
      );
      for (const kind of draft.quarry) {
        const body = bodyIn(draft, kind);
        if (body === null) continue;
        const { stock } = body;
        // What went down comes back, or the aim could be out of reach.
        const again = Math.max(stock.again, 40);
        amendBody(draft, kind, { stock: { ...stock, again } });
        when(draft, kind, hole, 'peril', [
          { do: 'end', to: 'a' },
          { do: 'cost' },
        ]);
        leads(draft, kind, hole, -0.6);
      }
    },
  },
} satisfies Record<string, Extra>;
