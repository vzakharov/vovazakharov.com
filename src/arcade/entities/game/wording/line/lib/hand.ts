import {
  type Deed,
  isFaller,
  type KindId,
  NOTHING,
  type Pull,
  YOU,
} from '../../../design';
import { effectOf } from '../../reading';
import { PRESSED, PUSHED, PUSHED_ASLOPE } from '../config/hands';
import { GOES, SAYS } from '../config/sayings';
import {
  type Figures,
  isOfButton,
  type Named,
  type Said,
  type Teller,
  type Told,
} from './teller';

/** Which way whatever is loose falls, in a figure and in words. */
type WayDown = { sign: Figures[number]; way: string };

/** Which way down is by each pull; null for one that nobody has to be told of. */
export const WAYS_DOWN: Record<Pull, WayDown | null> = {
  none: null,
  down: null,
  left: { sign: 'left', way: 'TO THE LEFT' },
  right: { sign: 'right', way: 'TO THE RIGHT' },
  centre: { sign: 'together', way: 'TO THE MIDDLE' },
  out: { sign: 'edge', way: 'TO THE EDGES' },
  player: { sign: 'after', way: 'TOWARDS YOU, WHEREVER YOU ARE' },
};

/** The same where it is another every so often. */
const ANOTHER_WAY: WayDown = {
  sign: 'time',
  way: 'THIS WAY, THEN THAT',
};

function pressed(deed: Deed): Figures {
  switch (deed.do) {
    case 'shoot':
    case 'lay':
    case 'build': {
      return ['button', 'gives', deed.kind];
    }
    case 'dash': {
      return ['button', 'gives', YOU, 'dash'];
    }
    case 'blink': {
      return ['button', 'gives', YOU, 'warp'];
    }
    case 'blast': {
      return ['button', 'gives', 'all', 'away', YOU];
    }
    case 'call': {
      return ['button', 'gives', deed.kind, 'after', YOU];
    }
    case 'flip': {
      return ['button', 'gives', 'falls'];
    }
    case 'swap': {
      return ['button', 'gives', YOU, 'warp', deed.kind];
    }
    case 'hue': {
      return ['button', 'gives', YOU, 'colour'];
    }
    case 'hush': {
      return ['button', 'gives', 'all', 'still'];
    }
    case 'drop': {
      return ['button', 'gives', 'together', 'gone'];
    }
    default: {
      throw new TypeError(
        `Not a deed: ${JSON.stringify(deed satisfies never)}`,
      );
    }
  }
}

export function buttonTold({ design: { deed }, tell }: Teller): Told[] {
  if (deed === null) return [];
  const named: Named = 'kind' in deed ? { K: deed.kind } : {};
  const said: Said = deed.do === 'blink' ? { n: deed.reach } : {};
  return [tell(8.7, pressed(deed), PRESSED[deed.do], named, said)];
}

export function stickTold({ design, tell }: Teller): Told {
  const { control, kinds, laws } = design;
  const isPlain = control === 'walk' || control === 'float';
  const need = control === 'drop' ? 8.6 : isPlain ? 1 : 2.2;
  const aslope =
    WAYS_DOWN[laws.pull] ?? (laws.turnsEvery > 0 ? ANOTHER_WAY : null);
  if (isFaller(control) && aslope !== null) {
    const { sign, way } = aslope;
    const figures = ['stick', 'gives', YOU, 'falls', sign] as const;
    // Nobody can try which way down is without falling.
    return tell(8.65, figures, PUSHED_ASLOPE[control], {}, { way });
  }
  if (control !== 'swing') {
    return tell(need, ['stick', 'gives', YOU], PUSHED[control]);
  }
  const peg = kinds.findLastIndex(
    ({ role, form }) => role === 'ground' && form === 'body',
  );
  return tell(7.5, ['button', 'gives', YOU, 'away', peg], PUSHED.swing, {
    K: peg,
  });
}

/** How a thing goes about by itself, where that has anything to do with anyone. */
export function goingTold(
  { design: { kinds }, tell }: Teller,
  need: number,
  kind: KindId,
): Told | null {
  const shape = kinds[kind];
  if (shape?.form !== 'body') return null;
  const { drive, pack } = shape;
  const say = (
    patterns: readonly string[],
    figures: Figures,
    whom: KindId = YOU,
  ): Told => tell(need, figures, patterns, { K: kind, W: whom });
  switch (drive.do) {
    case 'chase': {
      const { whom } = drive;
      const { sides: [first] = [], waves = null } = pack ?? {};
      return waves === null || first === 'at'
        ? say(GOES.chase, [kind, 'after', whom], whom)
        : say(GOES.waves, [kind, 'time', 'after', whom], whom);
    }
    case 'flee': {
      return say(GOES.flee, [kind, 'away', drive.whom], drive.whom);
    }
    case 'follow': {
      return say(GOES.follow, [kind, 'after', drive.tile], drive.tile);
    }
    case 'circle': {
      return say(GOES.circle, [kind, 'together', drive.whom], drive.whom);
    }
    case 'mimic': {
      return drive.sign === 1
        ? say(GOES.mimic, [YOU, 'left', kind, 'left'])
        : say(GOES.mirror, [YOU, 'left', kind, 'right']);
    }
    case 'stalk': {
      return say(GOES.stalk, [kind, 'behind', YOU]);
    }
    case 'statue': {
      return say(GOES.statue, ['stick', 'gives', kind, 'after', YOU]);
    }
    case 'echo': {
      return say(GOES.echo, [kind, 'after', YOU, 'time']);
    }
    case 'rally': {
      const { whom } = drive;
      return say(GOES.rally, [kind, 'meets', whom, 'gives', 'away'], whom);
    }
    case 'vie': {
      return say(GOES.vie, [kind, 'after', drive.after], drive.after);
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

/** How the player gets a thing to where it does what it does, the surest way; null where there is none. */
export function wayTold(
  teller: Teller,
  need: number,
  kind: KindId,
): Told | null {
  const { design, tell } = teller;
  const { rules, kinds, laws, control, falling } = design;
  const shape = kinds[kind];
  if (kind === YOU || shape === undefined || isOfButton(teller, kind)) {
    return null;
  }
  const met = rules.filter(({ a, b }) => a === YOU && b === kind);
  if (met.some((rule) => effectOf(rule, 'take') !== undefined)) {
    const figures = [YOU, 'meets', kind, 'gives', YOU, kind] as const;
    return tell(need, figures, SAYS.carries, { K: kind });
  }
  const isKnocked = met.some(
    (rule) =>
      effectOf(rule, 'fling')?.to === 'b' ||
      effectOf(rule, 'bounce')?.to === 'b',
  );
  if (isKnocked || (shape.form === 'tile' && shape.shoved)) {
    const figures = [YOU, 'meets', kind, 'gives', 'away'] as const;
    const patterns = isKnocked ? SAYS.bats : SAYS.pushes;
    return tell(need, figures, patterns, { K: kind });
  }
  if (laws.trail === kind && kind !== NOTHING) {
    return tell(need, [YOU, 'gives', kind], SAYS.leaves, { K: kind });
  }
  if (falling?.of === kind) {
    return tell(need, [YOU, 'falls', 'gives', kind], SAYS.lands, { K: kind });
  }
  if (shape.form === 'tile') {
    const ground = kinds.findIndex((one) => one.form === 'tile' && one.dug);
    if (!shape.falls || ground === -1) return null;
    const figures = [YOU, 'meets', ground, 'gives', kind, 'falls'] as const;
    return tell(need, figures, SAYS.undermines, { K: kind });
  }
  if (shape.heavy && control === 'tilt') {
    const figures = ['stick', 'gives', kind, 'falls'] as const;
    return tell(need, figures, SAYS.slides, { K: kind });
  }
  return goingTold(teller, need, kind);
}
