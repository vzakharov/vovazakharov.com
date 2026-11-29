import { KICKS, pulse } from '@/clip/shared/score';
import type { Drawing, Shot } from '@/clip/shared/timeline';
import { aerobics } from '@/clip/widgets/channels';
import { gigInsert, rocketEars } from '@/clip/widgets/gig';
import {
  FRAMINGS,
  lyricBreak,
  meadowBurst,
  meadowParty,
  syllableSuns,
} from '@/clip/widgets/meadow-party';
import { spoonBunny } from '@/clip/widgets/spoon-bunny';
import { gougedThrough, wardInsert } from '@/clip/widgets/ward';

import { sectionNamed } from './stand-in';

/** A storyline's picture `along` the chorus, 0 to 1, so each return can be further on. */
type Storyline = (along: number) => Drawing;

/**
 * The storylines the `I` slots cut to, one after another round the list. The
 * meadow, the ward wall and the aerobics show have slots of their own.
 */
const STORYLINES: readonly Storyline[] = [
  () => rocketEars(),
  (along) => spoonBunny(0.5 + 0.3 * along),
  () => rocketEars(),
  () => gigInsert,
];

const { from: opening, to: closing } = sectionNamed('chorus');

// «счастья» is sung from 44.84 s, where the vocal stem opens again, and a
// kick lands with it: the meadow's first frame.
const SCHASTYA = 44.84;
const BURST =
  KICKS.toSorted(
    (a, b) => Math.abs(a - SCHASTYA) - Math.abs(b - SCHASTYA),
  )[0] ?? SCHASTYA;
// The burst holds through the pulse it lands in and two more.
const BURST_PULSES = 3;

// From the pulse after the burst, a slot a half-time pulse: M the meadow, W the
// ward wall, A the aerobics show, I the next of `STORYLINES`. A run of one
// letter is one shot. Laid on the lines: the wall on «ненастье», «на стене
// дурдома», «выскребу три слова» and «Как, сука, хорошо», which finishes it.
const ROTATION = 'AAMWMIMIWMAAWIMIMW';

// The story's, which shows no more of «СУКА» than «СУ»: the ward's third slot,
// the rest of the word, cuts to the meadow instead.
const STORY_ROTATION = 'AAMWMIMIWMAAMIMIMW';

/** How far a ward slot's shot gouges the line, from and to. */
type Gouge = readonly [from: number, to: number];

// The film's ward slots, which key each ward shot's gouge, so a slot the story
// cuts away moves no other on.
const WARD_SLOTS = Array.from(ROTATION, (_, n) => n).filter(
  (n) => ROTATION[n] === 'W',
);

// The film's: a share of the line at each ward slot, the last finishing it.
const FILM_GOUGES: readonly Gouge[] = WARD_SLOTS.map((_, k) => [
  k / WARD_SLOTS.length,
  (k + 1) / WARD_SLOTS.length,
]);

// The story's: the second slot's stops at «СУ», slowed to fill the slot.
const STORY_GOUGES: readonly Gouge[] = FILM_GOUGES.map(([from, to], k) =>
  k === 1 ? [from, gougedThrough('КАК, СУ')] : [from, to],
);

// The aerobics show's nearness across the chorus: its backing line freezes
// and turns to the camera between its first return and its second.
const AEROBICS_NEARNESS = [0.5, 0.75] as const;

/** Where each pulse after the burst starts; a last sliver under half a pulse joins the one before. */
function pulseStarts(): number[] {
  const { fraction, seconds } = pulse(BURST);
  const first = BURST - fraction * seconds + BURST_PULSES * seconds;
  const starts: number[] = [];
  for (let at = first; at < closing - seconds / 2; at += seconds) {
    starts.push(at);
  }
  return starts;
}

const alongAt = (t: number): number => (t - opening) / (closing - opening);

/**
 * The rotation after the burst, laid by `slots`. The meadow's framing changes
 * at every return, each ward slot gouges the line as `gouges` has it at that
 * slot's place in the film's rotation, and the storylines are taken in turn.
 */
function rotation(slots: string, gouges: readonly Gouge[]): Shot[] {
  const slotAt = (n: number): string => slots[n % slots.length] ?? 'M';
  const starts = pulseStarts();
  const runs = starts.filter((_, n) => n === 0 || slotAt(n) !== slotAt(n - 1));
  let framing = 1;
  let storyline = 0;
  return runs.map((from, r) => {
    const to = runs[r + 1] ?? closing;
    const n = starts.indexOf(from);
    const slot = slotAt(n);
    const along = alongAt(from);
    if (slot === 'W') {
      const gouge = gouges[WARD_SLOTS.indexOf(n % slots.length)];
      if (gouge === undefined) {
        throw new Error(`Slot ${String(n)} is no ward slot of the film's`);
      }
      return { from, to, draw: wardInsert(...gouge) };
    }
    if (slot === 'A') {
      const [first, last] = AEROBICS_NEARNESS;
      return { from, to, draw: aerobics(first + (last - first) * along) };
    }
    if (slot === 'I') {
      const pick =
        STORYLINES[storyline % STORYLINES.length] ?? (() => gigInsert);
      storyline += 1;
      return { from, to, draw: pick(along) };
    }
    const name = FRAMINGS[framing % FRAMINGS.length] ?? 'wide';
    framing += 1;
    return { from, to, draw: meadowParty(name) };
  });
}

/** The chorus after its break: the meadow's burst, then the rotation. */
function afterBreak(rotated: readonly Shot[]): Shot[] {
  return [
    { from: BURST, to: rotated[0]?.from ?? closing, draw: meadowBurst },
    ...rotated,
  ];
}

/**
 * The chorus: «не сдохнуть бы» on black, word by word, then the meadow, seen
 * for the first time, slamming in on the kick under «счастья» and cut on the
 * half-time pulse with the ward wall, the aerobics show and the other
 * storylines.
 */
export const CHORUS_SHOTS: readonly Shot[] = [
  { from: opening, to: BURST, draw: lyricBreak },
  ...afterBreak(rotation(ROTATION, FILM_GOUGES)),
];

/**
 * The story's chorus, laid over the film's: a sun a syllable up to the same
 * burst, and a rotation that shows no more of «СУКА» than «СУ».
 */
export const STORY_CHORUS: readonly Shot[] = [
  { from: opening, to: BURST, draw: syllableSuns },
  ...afterBreak(rotation(STORY_ROTATION, STORY_GOUGES)),
];
