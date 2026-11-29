import { sectionNamed } from '@/clip/shared/score';
import type { Drawing, Shot } from '@/clip/shared/timeline';
import { gigClose, gigPart, gigWide, rocketEars } from '@/clip/widgets/gig';

import { beatsOf } from './stand-in';

const DOUBLE = sectionNamed('double time');
const { from, to } = DOUBLE;

const wide = gigWide();

// The section cut on the half-beat, each entry a picture and how many
// half-beats it holds: the wide slams in, then pieces of the players tear by,
// a whole player now and then. The singer's roar is his face filling the
// frame, mouth open. The audience's ears come back further along each time —
// twitching, then smoking — and take the last two bars and a half: sparks at
// the roots, the lift-off, the first of them rising over the heads as the
// verse comes in.
const CUTS: ReadonlyArray<readonly [Drawing, number]> = [
  [wide, 2],
  [gigPart('guitar pick'), 1],
  [gigPart('drums sticks'), 1],
  [gigPart('bass headstock'), 2],
  [gigPart('vocal jaw'), 1],
  [gigPart('boot'), 1],
  [rocketEars(0.03), 2],
  [gigPart('guitar eye'), 1],
  [gigPart('bass neck'), 1],
  [gigPart('drums tom'), 1],
  [gigPart('vocal eye'), 1],
  [wide, 1],
  [gigPart('vocal roar'), 3],
  [gigPart('drums jaw'), 1],
  [rocketEars(0.22), 2],
  [gigClose('vocal'), 1],
  [gigPart('bass pick'), 1],
  [rocketEars(0.34), 9],
];

function cuts(): Shot[] {
  let half = 0;
  return CUTS.map(([draw, halves]) => {
    const span = beatsOf(DOUBLE, half / 2, (half + halves) / 2);
    half += halves;
    return { ...span, to: Math.min(to, span.to), draw };
  });
}

/** Double time: the band live in the studio, torn apart on the half-beat. */
export const DOUBLE_SHOTS: readonly Shot[] = [
  { from, to, draw: wide },
  ...cuts(),
];
