import { rollsOf } from '@/arcade/shared/rolls';
import {
  bodyOf,
  type Design,
  type GameRole,
  type Happening,
  type KindId,
  PLAIN_LAWS,
  ROLES,
  type Standing,
  stockOf,
  tileOf,
} from '@/arcade/entities/game';

import { onTape, type SoundOf } from './making';

const TILES: ReadonlySet<GameRole> = new Set([
  'ground',
  'changed',
  'place',
  'trail',
  'supply',
]);

/** A game with a kind of every role, and two of what is sought: not one to play, but nothing in it goes without a sound. */
export const EVERYTHING: Design = {
  board: { wide: 24, tall: 18, plan: 'open', wall: 1 },
  laws: PLAIN_LAWS,
  kinds: [...ROLES, 'quarry' as const].map((role) =>
    TILES.has(role)
      ? tileOf({ role, stock: stockOf(3) })
      : bodyOf({ role, stock: stockOf(role === 'you' ? 1 : 3), speed: 4 }),
  ),
  rules: [],
  reactions: [],
  aim: { want: 'none', of: 1 },
  losses: [],
  control: 'walk',
  deed: null,
  meter: null,
  lives: 3,
  quickens: 0.1,
  seed: 11,
  leads: [],
};

/** How that game stands as it begins. */
export const FRESH: Standing = {
  ticks: 0,
  score: 0,
  lives: 3,
  nthRound: 1,
  status: 'playing',
  progress: 0,
  meter: null,
  time: null,
  safe: false,
  scared: false,
  fallsTo: 0,
  next: 0,
  rank: null,
  lap: null,
};

/** Machine `number`, with that game in it. */
export const machineOf = (number: string): SoundOf => ({
  design: EVERYTHING,
  name: 'Zorbax',
  rolls: rollsOf(number),
});

/** What happens in a play that is only told: in which second, what, to which kind. */
type Script = {
  told?: ReadonlyArray<readonly [at: number, what: Happening, kind: KindId]>;
  stands?: (at: number) => Partial<Standing>;
};

/** `seconds` of what `machine` sounds like through a play by `script`, stopped half a second before their end. */
export function tapedPlay(
  machine: SoundOf,
  seconds: number,
  { told = [], stands = () => ({}) }: Script = {},
  rate = 22_050,
) {
  const made = onTape(machine, rate);
  const { tape } = made;
  const voice = made.playOn(tape);
  const frames = Math.round((seconds - 0.5) * 60);
  let next = 0;
  for (let frame = 0; frame < frames; frame += 1) {
    const at = frame / 60;
    tape.wind(at);
    for (; (told[next]?.[0] ?? Number.POSITIVE_INFINITY) <= at; next += 1) {
      const [, what, kind] = told[next] ?? [0, 'score', 0];
      voice.hear(what, kind);
    }
    voice.follow({ ...FRESH, ticks: Math.floor(at * 30), ...stands(at) });
  }
  tape.wind(seconds - 0.5);
  voice.stop();
  return { ...made, samples: tape.mixed(seconds) };
}
