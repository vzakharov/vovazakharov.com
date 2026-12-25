import {
  type Design,
  type Kind,
  type KindId,
  NOTHING,
  YOU,
} from '../../../design';
import { type Entry, type Trait, TRAITS } from '../../lexicon';
import { type Act, actsOf, handlesOf, isDeath } from '../../reading';
import type { Figure } from '../../speech';
import {
  ALIVE,
  BY_CONTROL,
  BY_DRIVE,
  BY_ROLE,
  type Call,
  WILFUL,
} from '../config/calls';

/** A kind as a part to be played: what is asked for it, and what would not do. */
export type Part = {
  kind: KindId;
  calls: ReadonlyArray<readonly [Trait, number]>;
  figures: readonly Figure[];
  /** Goes by a will of its own; `null` for what a thing or a creature could do alike. */
  alive: boolean | null;
  /** How a stuff would do for it, which cannot be counted. */
  mass: number;
  isYou: boolean;
  /** Whether it is only in the way, whatever it was before. */
  isNuisance: boolean;
};

/** What the aim makes of a kind, and so what it had better be. */
function byAim(
  { aim, deed }: Design,
  kind: KindId,
  acts: readonly Act[],
): Call {
  switch (aim.want) {
    case 'none':
    case 'tally': {
      const done = acts.filter(({ whom }) => whom === kind);
      if (aim.want === 'none' && aim.of !== kind) return {};
      if (done.some(({ into }) => into !== null)) return { rung: 1, ward: 1 };
      const isYours = done.some(({ who }) => who === YOU);
      if (isYours) return { loot: 3 };
      const isShot =
        deed?.do === 'shoot' && done.some(({ who }) => who === deed.kind);
      return isShot ? { bad: 3 } : { bad: 1.5, shy: 1 };
    }
    case 'many': {
      return aim.of === kind ? { loot: 1.5, grows: 1 } : {};
    }
    case 'band': {
      return aim.of === kind ? { tame: 3, shy: 1, grows: 1 } : {};
    }
    case 'cover': {
      return aim.of === kind ? { grows: 2, trace: 2 } : {};
    }
    case 'apart': {
      const isOne = aim.left === kind || aim.right === kind;
      return isOne ? { tame: 3, shy: 1 } : {};
    }
    case 'together':
    case 'penned': {
      return aim.of === kind ? { tame: 3, shy: 2, ward: 1 } : {};
    }
    case 'joined': {
      if (aim.by === kind) return { link: 6 };
      return aim.from === kind || aim.to === kind ? { goal: 4 } : {};
    }
    case 'order': {
      return aim.of === kind ? { rung: 5 } : {};
    }
    case 'last': {
      return {};
    }
    default: {
      throw new TypeError(`Not an aim: ${JSON.stringify(aim satisfies never)}`);
    }
  }
}

/** What a kind's own nature asks for: how it falls, spreads, is pushed. */
function byNature(shape: Kind): Call {
  if (shape.form === 'body') {
    const { drive, ghostly, heavy } = shape;
    return {
      ...BY_DRIVE[drive.do],
      ...(ghostly && drive.do !== 'drift' ? { floats: 1 } : {}),
      ...(heavy ? { heavy: 1 } : {}),
    };
  }
  const { falls, shoved, dug, spreads, fades, blinks, solid } = shape;
  return {
    ...(falls ? { heavy: 4 } : {}),
    ...(shoved ? { pushed: 5 } : {}),
    ...(dug ? { soil: 6 } : {}),
    ...(spreads === undefined ? {} : { grows: 5 }),
    ...(fades === undefined && blinks === undefined ? {} : { brief: 1.5 }),
    ...(fades === undefined || fades.into === NOTHING ? {} : { ripens: 6 }),
    ...(solid && !falls && !shoved && !dug ? { wall: 1 } : {}),
  };
}

const LAID: Call = { laid: 4 };

function byHandle(design: Design, kind: KindId): Call {
  const handles = handlesOf(design, kind);
  if (handles.includes('lay')) return LAID;
  if (handles.includes('build')) return { laid: 2, wall: 2 };
  if (handles.includes('trail')) return { trace: 4 };
  return handles.includes('fill') ? { grows: 2, trace: 2 } : {};
}

const pairsOf = (call: Call): ReadonlyArray<readonly [Trait, number]> =>
  TRAITS.flatMap((trait) => {
    const weight = call[trait];
    return weight === undefined ? [] : [[trait, weight] as const];
  });

const summed = (calls: readonly Call[]): Call => {
  const all: Call = {};
  for (const [trait, weight] of calls.flatMap((call) => pairsOf(call))) {
    all[trait] = (all[trait] ?? 0) + weight;
  }
  return all;
};

export function partOf(design: Design, kind: KindId, shape: Kind): Part {
  const acts = actsOf(design);
  const isDeadly = design.rules.some(
    (rule) => (rule.a === kind || rule.b === kind) && isDeath(rule),
  );
  const isYou = kind === YOU;
  const isWilful = shape.form === 'body' && WILFUL.includes(shape.drive.do);
  const isLoose =
    shape.form === 'body' &&
    (shape.drive.do !== 'still' ||
      shape.role === 'quarry' ||
      shape.role === 'ward');
  const isStrewn =
    shape.form === 'tile' &&
    (shape.stock.place === 'everywhere' ||
      shape.spreads !== undefined ||
      shape.dug ||
      shape.role === 'trail');
  const { aim, control } = design;
  const isCounted =
    aim.want === 'tally' ||
    ('count' in aim && 'of' in aim && aim.of === kind) ||
    (aim.want === 'none' && aim.of === kind && !isStrewn);
  return {
    kind,
    isYou,
    isNuisance: ['hazard', 'ground'].includes(shape.role),
    calls: isYou
      ? pairsOf(BY_ROLE.you)
      : pairsOf(
          summed([
            BY_ROLE[shape.role],
            byAim(design, kind, acts),
            byNature(shape),
            byHandle(design, kind),
            isDeadly && shape.role !== 'foe' ? { hurts: 1.5 } : {},
          ]),
        ),
    figures: isYou ? BY_CONTROL[control] : [],
    alive: isWilful ? true : isLoose ? null : false,
    mass: shape.form === 'body' ? -5 : isStrewn ? 1.5 : isCounted ? -4 : -0.5,
  };
}

/** Traits that would be a waste, or a lie, in a part that does not call for them. */
const OUT_OF_PLACE: Call = {
  hero: 20,
  bad: 1.5,
  goal: 1,
  wall: 1,
  soil: 1,
  shot: 0.5,
  food: 0.5,
};

/** How `entry` would do for `part`, taken by itself. */
export function fitOf(part: Part, { traits, figure, mass }: Entry): number {
  if (part.isYou && !traits.has('hero')) return -20;
  let fit = mass ? part.mass : 0;
  const asked = new Set<Trait>();
  for (const [trait, weight] of part.calls) {
    asked.add(trait);
    if (traits.has(trait)) fit += weight;
  }
  if (part.isYou) return fit + (part.figures.includes(figure) ? 2 : 0);
  for (const [trait, cost] of pairsOf(OUT_OF_PLACE)) {
    if (traits.has(trait) && !asked.has(trait)) fit -= cost;
  }
  const isAlive = ALIVE.has(figure);
  if (part.alive === true && !isAlive) {
    const moves = ['hunts', 'shy', 'marches', 'sneaks', 'copies'] as const;
    if (!moves.some((move) => traits.has(move))) fit -= 5;
  }
  if (part.alive === false && isAlive) fit -= traits.has('sneaks') ? 2 : 4;
  return fit;
}
