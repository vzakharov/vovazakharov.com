import type {
  Design,
  GameRole,
  Happening,
  KindId,
} from '@/arcade/entities/game';

/** What a happening is to whoever plays, by which it is told by ear. */
export type Meaning =
  /** The aim has come nearer, or gone further off. */
  | 'near'
  | 'far'
  | 'good'
  | 'bad'
  /** Something that means harm has come. */
  | 'warns'
  | 'plain';

/** What there being one more of a kind means by its role, and one less. */
const MORE: Record<GameRole, Meaning> = {
  you: 'good',
  quarry: 'far',
  changed: 'near',
  tool: 'good',
  foe: 'warns',
  ward: 'good',
  place: 'plain',
  ground: 'plain',
  hazard: 'warns',
  shot: 'plain',
  trail: 'plain',
  supply: 'good',
};
const LESS: Record<GameRole, Meaning> = {
  you: 'bad',
  quarry: 'near',
  changed: 'far',
  tool: 'bad',
  foe: 'good',
  ward: 'bad',
  place: 'plain',
  ground: 'plain',
  hazard: 'good',
  shot: 'plain',
  trail: 'plain',
  supply: 'good',
};

/** Whether the aim wants more of `kind`, or fewer; null where it does not say. */
function wantsMore({ aim }: Design, kind: KindId): boolean | null {
  switch (aim.want) {
    case 'none': {
      return aim.of === kind ? false : null;
    }
    case 'many':
    case 'cover': {
      return aim.of === kind ? true : null;
    }
    case 'joined': {
      return aim.by === kind ? true : null;
    }
    case 'tally':
    case 'last':
    case 'band':
    case 'apart':
    case 'together':
    case 'penned':
    case 'order': {
      return null;
    }
    default: {
      throw new TypeError(`Not an aim: ${String(aim satisfies never)}`);
    }
  }
}

function ofNumber(design: Design, isMore: boolean, kind: KindId): Meaning {
  const wants = wantsMore(design, kind);
  if (wants !== null) return wants === isMore ? 'near' : 'far';
  const isLoss = design.losses.some(
    (loss) =>
      (loss.when === 'more' && isMore && loss.of === kind) ||
      (loss.when === 'fewer' && !isMore && loss.of === kind),
  );
  if (isLoss) return 'bad';
  const role = design.kinds[kind]?.role ?? 'ground';
  return (isMore ? MORE : LESS)[role];
}

/** What it means in a game that `what` happened to one of `kind`. */
export function meaningOf(
  design: Design,
  what: Happening,
  kind: KindId,
): Meaning {
  const role = design.kinds[kind]?.role ?? 'ground';
  switch (what) {
    case 'turn':
    case 'bring':
    case 'close': {
      return ofNumber(design, true, kind);
    }
    case 'end': {
      return ofNumber(design, false, kind);
    }
    case 'tally': {
      return 'near';
    }
    case 'score':
    case 'fill':
    case 'scare': {
      return 'good';
    }
    case 'die': {
      return 'bad';
    }
    case 'take': {
      return role === 'foe' || role === 'hazard' ? 'bad' : 'good';
    }
    case 'stun': {
      // In an order, what is met out of turn is what the machine tells as stunned.
      if (design.aim.want === 'order' && design.aim.of === kind) return 'far';
      return role === 'foe' ? 'good' : role === 'you' ? 'bad' : 'plain';
    }
    case 'fling':
    case 'bounce':
    case 'warp':
    case 'enter':
    case 'leave':
    case 'drop':
    case 'flip':
    case 'dig':
    case 'shove':
    case 'jump':
    case 'deed': {
      return 'plain';
    }
    default: {
      throw new TypeError(`Not a happening: ${String(what satisfies never)}`);
    }
  }
}
