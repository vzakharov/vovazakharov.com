import type { Rolls } from '@/arcade/shared/rolls';
import type { Design, KindId } from '@/arcade/entities/game';

import { type Chip, DUTIES, type Row } from '../../chip';
import { pitchAt, type Scale } from '../../score';
import type { Meaning } from './meaning';

/** What a kind sounds like whatever befalls it, which no other kind in its game does. */
export type Mark = {
  /** Its own degree of the scale. */
  scaleDegree: number;
  /** The colour of its tone, and the interval it speaks in, in degrees. */
  timbre: number;
  interval: number;
};

/** What has come about, and when. */
type Occasion = {
  meaning: Meaning;
  /** Whether there are so many of the kind that what befalls one of them is heard all the time. */
  isCommon: boolean;
  /** The degree that the round's nearness to its aim has climbed to. */
  climbed: number;
  /** How many times it has been asked for before, of a few that are told apart. */
  nth: number;
  /** The machine's own dice, the same whatever happens. */
  dice: Rolls;
};

/** Where and how a machine is asked for one cry. */
export type Ask = Mark &
  Occasion & {
    /** The pitch of the kind, and of any degree of the scale. */
    own: number;
    at: (degree: number) => number;
  };

/** What a cry has of a tone, and of a noise. */
export type Cry = { tone?: readonly Row[]; burst?: readonly Row[] };

/** One of `all`, the same one for all that a machine calls `name`. */
export const ways =
  (name: string, all: ReadonlyArray<(ask: Ask) => Cry>) =>
  (ask: Ask): Cry =>
    ask.dice.among(name, all)(ask);

/** The clock of a noise for what has a pitch of its own. */
export const clockOf = (own: number): number => 104 + (own - 69) * 0.9;

/** How many of a kind make what befalls them common. */
const COMMON = 12;

export const isCommonIn = ({ kinds }: Design, kind: KindId): boolean => {
  const stock = kinds[kind]?.stock;
  return (
    stock !== undefined &&
    (stock.place === 'everywhere' ||
      stock.place === 'lattice' ||
      stock.count >= COMMON)
  );
};

/** The mark of each kind of `design`: the bigger it is, the lower. */
export function marksOf(
  { kinds }: Design,
  { waves }: Chip,
  rolls: Rolls,
): readonly Mark[] {
  const sizes = kinds.map((kind) => (kind.form === 'body' ? kind.size : 0.5));
  const order = rolls
    .shuffled(
      'order',
      kinds.map((_, kind) => kind),
    )
    .toSorted((one, other) => (sizes[other] ?? 0) - (sizes[one] ?? 0));
  const apart = kinds.length > 7 ? 1 : 2;
  const isBell = waves.tone.shape === 'bell';
  return kinds.map((_, kind) => {
    const of = rolls.under(String(kind));
    return {
      scaleDegree: Math.round(
        5 + apart * (order.indexOf(kind) - (kinds.length - 1) / 2),
      ),
      timbre: isBell ? 1 + 3 * of.share('bright') : of.among('duty', DUTIES),
      interval: of.among('leap', [2, 4, 3, 7]),
    };
  });
}

export const askOf = (mark: Mark, scale: Scale, occasion: Occasion): Ask => ({
  ...mark,
  ...occasion,
  own: pitchAt(scale, mark.scaleDegree),
  at: (degree) => pitchAt(scale, degree),
});
