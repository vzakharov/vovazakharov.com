import { type Deed, type KindId, NOTHING, YOU } from '../../../design';
import { effectOf } from '../../reading';
import { GOES, GOES_OTHERWISE, PRESSED, PUSHED, SAYS } from '../config/sayings';
import type { Sign } from '../model/line';
import type { Named, Said, Teller, Told } from './teller';

type Figures = ReadonlyArray<KindId | Sign>;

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

/** What the button does; nothing where there is none. */
export function buttonTold({ design: { deed }, tell }: Teller): Told[] {
  if (deed === null) return [];
  const named: Named = 'kind' in deed ? { K: deed.kind } : {};
  const said: Said = deed.do === 'blink' ? { n: deed.reach } : {};
  return [tell(8, pressed(deed), PRESSED[deed.do], named, said)];
}

export function stickTold({ design: { control, kinds }, tell }: Teller): Told {
  const need = control === 'walk' || control === 'float' ? 1 : 2.2;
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
  const { drive } = shape;
  const pattern = GOES[drive.do];
  if (pattern === null) return null;
  const say = (figures: Figures, whom: KindId = YOU): Told =>
    tell(need, figures, pattern, { K: kind, W: whom });
  switch (drive.do) {
    case 'chase': {
      return say([kind, 'after', drive.whom], drive.whom);
    }
    case 'flee': {
      return say([kind, 'away', drive.whom], drive.whom);
    }
    case 'follow': {
      return say([kind, 'after', drive.tile], drive.tile);
    }
    case 'circle': {
      return say([kind, 'together', drive.whom], drive.whom);
    }
    case 'mimic': {
      return drive.sign === 1
        ? say([YOU, 'left', kind, 'left'])
        : tell(need, [YOU, 'left', kind, 'right'], GOES_OTHERWISE, { K: kind });
    }
    case 'stalk': {
      return say([kind, 'behind', YOU]);
    }
    case 'statue': {
      return say(['stick', 'gives', kind, 'after', YOU]);
    }
    case 'echo': {
      return say([kind, 'after', YOU, 'time']);
    }
    default: {
      return null;
    }
  }
}

/** Whether `kind` comes of the button, whose line says all there is to it. */
export const isPressed = (
  { design: { deed } }: Teller,
  kind: KindId,
): boolean => deed !== null && 'kind' in deed && deed.kind === kind;

/** How the player gets a thing to where it does what it does, the surest way; null where there is none. */
export function wayTold(
  teller: Teller,
  need: number,
  kind: KindId,
): Told | null {
  const { design, tell } = teller;
  const { rules, kinds, laws, control } = design;
  const shape = kinds[kind];
  if (kind === YOU || shape === undefined || isPressed(teller, kind)) {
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
    return tell(need, figures, SAYS.pushes, { K: kind });
  }
  if (laws.trail === kind && kind !== NOTHING) {
    return tell(need, [YOU, 'gives', kind], SAYS.leaves, { K: kind });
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
