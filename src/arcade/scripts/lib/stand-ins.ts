/** Words for a game before any are found for it, and a tongue to say them in, so that its glass can be judged. */
import type { Line, Machine, Shown, Tongue } from '@/arcade/features/picture';
import type { Rolls } from '@/arcade/shared/rolls';
import type {
  Aim,
  Control,
  Deed,
  Design,
  Figure,
  KindId,
  Name,
  Role,
  Rule,
} from '@/arcade/entities/game';

/** What a kind may well be, by what it is to the player. */
const FIGURES_OF: Record<Role, readonly Figure[]> = {
  you: ['person', 'craft', 'robot', 'beast', 'insect', 'fish', 'bird', 'hand'],
  quarry: ['gem', 'star', 'fruit', 'egg', 'flower', 'crown', 'bell', 'lamp'],
  changed: ['lamp', 'flower', 'heart', 'star', 'book'],
  tool: ['ball', 'wheel', 'cup', 'insect', 'key', 'bird'],
  foe: ['ghost', 'skull', 'blob', 'beast', 'robot', 'insect', 'eye', 'craft'],
  ward: ['house', 'egg', 'person', 'tree', 'heart'],
  place: ['mark', 'door', 'cup', 'house'],
  ground: ['brick', 'stone', 'crate', 'tree', 'pipe', 'tower', 'sand', 'grass'],
  hazard: ['flame', 'web', 'water', 'bone', 'cloud'],
  shot: ['ball', 'drop', 'star', 'bone'],
  trail: ['web', 'grass', 'water', 'sand', 'pipe'],
  supply: ['heart', 'cup', 'fruit', 'drop', 'key'],
};

const ONE: readonly string[] = [
  'STAR',
  'MIDNIGHT',
  'TURBO',
  'IRON',
  'LOST',
  'CRAZY',
  'NEON',
  'DOCTOR',
  'GRAND',
  'VIPER',
];
const OTHER: readonly string[] = [
  'ORCHARD',
  'PATROL',
  'MOTH',
  'HARVEST',
  'LAGOON',
  'QUARRY',
  'ZONE',
  'PANIC',
  'KEEPER',
  'BOULEVARD',
];

const HANDS: Record<Control, string> = {
  walk: 'STICK TO STEP',
  glide: 'STICK TO TURN. YOU NEVER STOP',
  float: 'STICK TO FLY ANY WAY',
  skid: 'STICK TO PUSH. MIND THE ICE',
  ship: 'LEFT AND RIGHT TO TURN, UP TO THRUST',
  run: 'LEFT AND RIGHT TO RUN, UP TO JUMP',
  flap: 'UP TO FLAP',
  rail: 'LEFT AND RIGHT TO SLIDE',
  rim: 'STICK TO GO ROUND THE EDGE',
  swing: 'BUTTON TO LET GO AND CATCH ON',
  turret: 'LEFT AND RIGHT TO TURN',
  tilt: 'STICK TO TIP THE FLOOR',
  hand: 'STICK TO POINT',
};

const the = (kind: KindId): Shown => ({ kind });
const MEETS: Shown = { sign: 'meets' };
const GIVES: Shown = { sign: 'gives' };
const GONE: Shown = { sign: 'gone' };
const ALL: Shown = { sign: 'all' };
const WON: Shown[] = [GIVES, { sign: 'round' }];

/** What an aim looks like when it is met. */
function wanted(aim: Aim): Shown[] {
  switch (aim.want) {
    case 'none': {
      return [ALL, the(aim.of), GONE, ...WON];
    }
    case 'many':
    case 'band':
    case 'cover':
    case 'together':
    case 'penned':
    case 'order': {
      return [ALL, the(aim.of), ...WON];
    }
    case 'apart': {
      return [ALL, the(aim.left), ALL, the(aim.right), ...WON];
    }
    case 'joined': {
      return [the(aim.from), the(aim.by), the(aim.by), the(aim.to), ...WON];
    }
    case 'last': {
      return [the(0), { sign: 'time' }, ...WON];
    }
    case 'tally': {
      return [{ sign: 'points' }, { sign: 'points' }, ...WON];
    }
    default: {
      throw new TypeError(`Not an aim: ${String(aim satisfies never)}`);
    }
  }
}

/** What comes of two meeting, in the order it is done in. */
function told({ a, b, does }: Rule): Shown[] {
  const of = { a, b };
  const after = does.flatMap((effect): Shown[] => {
    switch (effect.do) {
      case 'end': {
        const kind = of[effect.to];
        return kind === 0 ? [{ sign: 'death' }] : [the(kind), GONE];
      }
      case 'turn': {
        return effect.into === 0
          ? [the(of[effect.to]), GONE]
          : [the(effect.into)];
      }
      case 'bring': {
        return [the(effect.kind)];
      }
      case 'cost': {
        return [{ sign: 'death' }];
      }
      case 'score':
      case 'tally': {
        return [{ sign: 'points' }];
      }
      default: {
        return [];
      }
    }
  });
  return [the(a), MEETS, the(b), GIVES, ...after.slice(0, 3)];
}

const pressed = (deed: Deed): Shown[] => [
  { sign: 'button' },
  GIVES,
  ...('kind' in deed ? [the(0), the(deed.kind)] : [the(0)]),
];

/** What a machine of `design` might say, by nothing but what its kinds are for. */
export function wordsFor(design: Design, rolls: Rolls): Machine['words'] {
  const names = design.kinds.map(({ role }, id): Name => {
    const figure = rolls.among(`figure/${String(id)}`, FIGURES_OF[role]);
    const one = figure.toUpperCase();
    return { one, many: `${one}S`, figure };
  });
  const name = (id: KindId): string => names[id]?.one ?? 'IT';
  const lines = design.rules
    .filter(({ why }) => why === 'peril' || why === 'means')
    .slice(0, 3)
    .map(
      (rule): Line => ({
        shows: told(rule),
        says: `${name(rule.a)} AND ${name(rule.b)} ${rule.why === 'peril' ? 'BAD' : 'GOOD'}`,
      }),
    );
  const { aim, deed, control } = design;
  return {
    title: `${rolls.among('one', ONE)} ${rolls.among('other', OTHER)}`,
    maker: rolls.among('maker', ['NOVACORE', 'TAKURA', 'BLUE COMET']),
    year: rolls.whole('year', 1979, 1987),
    story: ['NIGHT FALLS.', 'ONLY YOU ARE LEFT.'],
    names,
    card: [
      { shows: wanted(aim), says: 'DO THIS AND WIN' },
      ...lines,
      ...(deed === null
        ? []
        : [
            {
              shows: pressed(deed),
              says: `BUTTON TO ${deed.do.toUpperCase()}`,
            },
          ]),
      { shows: [{ sign: 'stick' }, GIVES, the(0)], says: HANDS[control] },
    ],
    won: 'ROUND CLEAR',
    lost: 'GAME OVER',
  };
}

/** Strokes a letter may be made of, on the letters' net. */
const STEMS = ['10 16', '20 26', '30 36', '00 06', '40 46', '00 40', '06 46'];
const LIMBS = [
  '10 30 41 43',
  '03 43',
  '41 45 36 16',
  '02 20 42',
  '05 16 36 45',
  '03 25 43',
  '00 22 40',
  '22 24',
  '10 01 03',
  '33 44 46',
];

/** A script nobody reads, and words in it, till there is a real one. */
export function tongueFor(rolls: Rolls): Tongue {
  const letters: Record<string, string> = {};
  for (let n = 0; n < 22; n += 1) {
    const stem = rolls.under(String(n)).among('stem', STEMS);
    const limb = LIMBS[n % LIMBS.length] ?? '03 43';
    letters[String.fromCodePoint(0xe0_00 + n)] = `${stem}|${limb}`;
  }
  const keys = Object.keys(letters);
  const word = (english: string): string => {
    const dice = rolls.under(`word/${english}`);
    const long = Math.max(2, Math.min(7, english.length - 1));
    return Array.from({ length: long }, (_, n) =>
      dice.among(String(n), keys),
    ).join('');
  };
  return {
    letters,
    runs: rolls.happens('left', 0.3) ? 'left' : 'right',
    say: (english) =>
      english.replaceAll(/[a-z]+/giu, (found) => word(found.toUpperCase())),
  };
}
