/** Words for a game before any are found for it, so that its glass can be judged. */
import type { Rolls } from '@/arcade/shared/rolls';
import type {
  Aim,
  CardLine,
  Control,
  Deed,
  Design,
  Figure,
  KindId,
  Name,
  Role,
  Words,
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

const saysOf = (figure: Figure): string => figure.toUpperCase();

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

const aimed = (aim: Aim): KindId[] => {
  if ('of' in aim) return [aim.of];
  if (aim.want === 'apart') return [aim.left, aim.right];
  if (aim.want === 'joined') return [aim.from, aim.to, aim.by];
  return [];
};

const pressed = (deed: Deed): CardLine => ({
  kinds: 'kind' in deed ? [deed.kind] : [],
  says: `BUTTON TO ${deed.do.toUpperCase()}`,
});

/** What a machine of `design` might say, by nothing but what its kinds are for. */
export function wordsFor(design: Design, rolls: Rolls): Words {
  const names = design.kinds.map(({ role }, id): Name => {
    const figure = rolls.among(`figure/${String(id)}`, FIGURES_OF[role]);
    return { one: saysOf(figure), many: `${saysOf(figure)}S`, figure };
  });
  const many = (id: KindId): string => names[id]?.many ?? 'THEM';
  const sought = aimed(design.aim);
  const lines = design.rules
    .filter(({ why }) => why === 'peril' || why === 'means')
    .slice(0, 3)
    .map(
      ({ a, b, why }): CardLine => ({
        kinds: [a, b],
        says:
          why === 'peril'
            ? `KEEP ${many(a)} AWAY FROM ${many(b)}`
            : `BRING ${many(a)} TO ${many(b)}`,
      }),
    );
  return {
    title: `${rolls.among('one', ONE)} ${rolls.among('other', OTHER)}`,
    maker: rolls.among('maker', [
      'NOVACORE',
      'TAKURA',
      'BLUE COMET',
      'AMSTAT ELECTRONICS',
    ]),
    year: rolls.whole('year', 1979, 1987),
    story: [
      `NIGHT FALLS ON THE ${rolls.among('other', OTHER)}.`,
      'ONLY YOU ARE LEFT.',
    ],
    names,
    card: [
      {
        kinds: sought,
        says: `SEE TO ALL THE ${sought.map((id) => many(id)).join(' AND ')}`,
      },
      ...lines,
      ...(design.deed === null ? [] : [pressed(design.deed)]),
      { kinds: [0], says: HANDS[design.control] },
    ],
    won: 'ROUND CLEAR',
    lost: 'GAME OVER',
  };
}
