import { type Design, type KindId, NOTHING, YOU } from '../../../design';
import { effectOf } from './acts';

/** What the player can do to have a kind be where it is wanted, the surest first. */
export const HANDLES = [
  'yourself',
  'carry',
  'shoot',
  'lay',
  'build',
  'push',
  'trail',
  'fill',
  /** It flees the player, who chases it there. */
  'chase',
  /** It comes after the player, who leads it there. */
  'lure',
  'copies',
  'mirrors',
  'echoes',
  /** It goes about the player. */
  'circles',
  /** It goes along a tile the player leaves or lays. */
  'follows',
  /** It flees another kind, which the player has a way with. */
  'scare',
  'undermine',
  'call',
  'swap',
  'knock',
  'blast',
  'lean',
  /** Something else sends it out. */
  'sent',
  /** It goes its own way, and there is nothing to be done about it. */
  'none',
] as const;
export type Handle = (typeof HANDLES)[number];

/** What drives a body, as something the player has a way with. */
function byDrive(design: Design, kind: KindId): Handle | null {
  const shape = design.kinds[kind];
  if (shape?.form !== 'body') return null;
  const { drive } = shape;
  switch (drive.do) {
    case 'flee': {
      return drive.whom === YOU ? 'chase' : 'scare';
    }
    case 'chase': {
      return drive.whom === YOU ? 'lure' : null;
    }
    case 'stalk':
    case 'statue': {
      return 'lure';
    }
    case 'mimic': {
      return drive.sign === 1 ? 'copies' : 'mirrors';
    }
    case 'echo': {
      return 'echoes';
    }
    case 'circle': {
      return drive.whom === YOU ? 'circles' : null;
    }
    case 'follow': {
      const isYours =
        drive.tile === design.laws.trail ||
        (design.deed !== null &&
          'kind' in design.deed &&
          design.deed.kind === drive.tile);
      return isYours ? 'follows' : null;
    }
    case 'still':
    case 'drift':
    case 'wander':
    case 'patrol':
    case 'march':
    case 'stream': {
      return null;
    }
    default: {
      throw new TypeError(
        `Not a drive: ${JSON.stringify(drive satisfies never)}`,
      );
    }
  }
}

const byDeed = ({ deed }: Design, kind: KindId): Handle | null => {
  if (deed === null || !('kind' in deed) || deed.kind !== kind) return null;
  return deed.do;
};

/** How the player has a way with `kind`, the surest first; `none` where there is none. */
export function handlesOf(design: Design, kind: KindId): readonly Handle[] {
  if (kind === YOU) return ['yourself'];
  const { kinds, rules, laws, deed, control } = design;
  const shape = kinds[kind];
  const met = rules.filter(({ a, b }) => a === YOU && b === kind);
  const found: Array<Handle | null | false> = [
    met.some((rule) => effectOf(rule, 'take') !== undefined) && 'carry',
    byDeed(design, kind),
    shape?.form === 'tile' && shape.shoved && 'push',
    laws.trail === kind && kind !== NOTHING && 'trail',
    laws.fills === kind && kind !== NOTHING && 'fill',
    byDrive(design, kind),
    shape?.form === 'tile' && shape.falls && 'undermine',
    met.some(
      (rule) =>
        effectOf(rule, 'fling')?.to === 'b' ||
        effectOf(rule, 'bounce')?.to === 'b',
    ) && 'knock',
    shape?.form === 'body' && shape.heavy && control === 'tilt' && 'lean',
    shape?.form === 'body' && deed?.do === 'blast' && 'blast',
    kinds.some(({ emits }) => emits?.kind === kind) && 'sent',
  ];
  const handles = found
    .filter((handle) => typeof handle === 'string')
    .toSorted((one, other) => HANDLES.indexOf(one) - HANDLES.indexOf(other));
  return handles.length === 0 ? ['none'] : handles;
}
