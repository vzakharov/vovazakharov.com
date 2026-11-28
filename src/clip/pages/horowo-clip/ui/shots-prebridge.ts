import {
  beatSeconds,
  CHANT,
  VERSE_CALLS,
  within,
} from '@/clip/shared/score';
import type { Shot } from '@/clip/shared/timeline';
import { channel } from '@/clip/widgets/channels';
import { spoonBunnyReveal } from '@/clip/widgets/spoon-bunny';

import { sectionNamed } from './stand-in';

const PREBRIDGE = sectionNamed('pre-bridge');
const { from, to } = PREBRIDGE;

/** The chanted «Хорошо»s that fall inside the pre-bridge, each a zap. */
const zaps = CHANT.filter((t) => within(PREBRIDGE, t) && t > from + 0.2);
const starts = [from, ...zaps];

// The bunny a step nearer the glass on every channel, and creeping on through
// each hold, so the last two channels end with its face on the glass.
const STEP = 0.3 / Math.max(1, starts.length - 1);
const nearness = (n: number): number => 0.6 + STEP * n;

// The verse ends on the channel before this one, so the crawl opens on one not yet seen.
const FIRST_CHANNEL = VERSE_CALLS.length;

const channels: readonly Shot[] = starts.map((start, n) => ({
  from: start,
  to: starts[n + 1] ?? to,
  draw: channel(FIRST_CHANNEL + n, nearness(n), {
    creep: n >= starts.length - 2 ? 0.25 : STEP,
  }),
}));

// The spoon bunny's head lands round on the last chant's «ШО», read off the
// vocal stem a kick after its «РО».
const lastChant = starts.at(-1) ?? from;
const SHO = 77.46;
if (!(SHO > lastChant && SHO < to)) {
  throw new Error('The last chant\'s «ШО» is not in the pre-bridge');
}

const reveal = spoonBunnyReveal({ from: SHO - 0.14, to: SHO });

/**
 * The pre-bridge: the zapping slowed to a crawl, one channel to each chant,
 * and on the last chant the spoon bunny turns round.
 */
export const PREBRIDGE_SHOTS: readonly Shot[] = [
  ...channels.slice(0, -1),
  { from: lastChant, to, draw: reveal },
];

/**
 * The bunny's face held half a bar from «ШО», into the bridge. It cuts into
 * the bridge's opening, so it goes after the bridge's shots.
 */
export const REVEAL_HOLD: Shot = {
  from: to,
  to: SHO + 2 * beatSeconds(PREBRIDGE),
  draw: reveal,
};
