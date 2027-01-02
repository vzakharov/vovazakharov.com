/** How long talk takes from a player's microphone to the ear of whoever hears them. */
import { z } from 'zod';

import { SAID_AT } from '@/cube/features/talk';

import type { PlayerPage } from './rehearsal-page';

/**
 * Page source that has `window.spoken` hold when each hundredth of a second of
 * the press under way came out of the microphone, and `window.sent` when the
 * page sent the sound of it on, by the frame that begins at. Each hundredth has
 * a time of its own, since on a busy machine a microphone gives less than a
 * second in one.
 */
const SPOKEN = `(() => {
  const begin = () => {
    window.spoken = [];
    window.sent = {};
  };
  // What is left of the press before may still be sent.
  begin();
  const post = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (said, ...rest) {
    if (said?.part === 'begin') begin();
    if (said?.part === 'sound') window.spoken.push(Date.now());
    return post.call(this, said, ...rest);
  };
  const socket = Object.getPrototypeOf(WebSocket.prototype);
  const send = socket.send;
  socket.send = function (data) {
    const at = data.startsWith('{') ? JSON.parse(data).sound?.at : undefined;
    if (at !== undefined) window.sent[at] = Date.now();
    return send.call(this, data);
  };
})()`;

/**
 * Page source that has `window.sounded` hold each stretch of talk the page
 * sounds: the frame of the press it begins at, when word of it `came`, and when
 * it is to be heard `from`. A page sounds a stretch as word of it comes, so the
 * last it was told is that stretch's own. Talk is told from the rooms' sounds by
 * its rate.
 */
const SOUNDED = `(() => {
  const start = AudioBufferSourceNode.prototype.start;
  window.sounded = [];
  AudioBufferSourceNode.prototype.start = function (when = 0, ...rest) {
    const at = window.told.at(-1)?.sound?.at;
    const isSaid = this.buffer?.sampleRate === ${String(SAID_AT)};
    if (at !== undefined && isSaid) {
      const came = Date.now();
      const from = came + 1000 * (when - this.context.currentTime);
      window.sounded.push({ at, came, from });
    }
    return start.call(this, when, ...rest);
  };
})()`;

const spokenSchema = z.object({
  spoken: z.array(z.number()),
  sent: z.record(z.string(), z.number()),
});

const soundedSchema = z.array(
  z.object({ at: z.number(), came: z.number(), from: z.number() }),
);

/** Has `talks` and `hears` note from now on, until either is opened anew, when talk is said and when it sounds. */
export async function timed(
  talks: PlayerPage,
  hears: PlayerPage,
): Promise<void> {
  await talks.evaluate(SPOKEN, z.unknown());
  await hears.evaluate(SOUNDED, z.unknown());
}

/** How many stretches of talk `hears` has sounded since it was `timed`. */
export const stretchesOn = async (hears: PlayerPage): Promise<number> =>
  hears.evaluate('window.sounded.length', z.number());

/** The legs of the way from mouth to ear: till it is written down and sent, till it comes, and till it sounds. */
const LEGS = ['to write it down', 'on the way', 'held back'] as const;

const middleOf = (values: readonly number[]): string =>
  (values.toSorted((a, b) => a - b)[values.length >> 1] ?? Infinity).toFixed(0);

/**
 * How long the stretches of the press under way took, the middle one of them,
 * whole and leg by leg, in words: all but what the hardware at both ends adds.
 */
export async function delayBetween(
  talks: PlayerPage,
  hears: PlayerPage,
): Promise<string> {
  const { spoken, sent } = await talks.evaluate(
    '({ spoken: window.spoken, sent: window.sent })',
    spokenSchema,
  );
  const sounded = await hears.evaluate('window.sounded', soundedSchema);
  const ways = sounded.flatMap(({ at, came, from }) => {
    const [said, left] = [spoken[at], sent[at]];
    if (said === undefined || left === undefined) return [];
    // A hundredth of a second comes as it is over.
    return [[left - (said - 10), came - left, from - came] as const];
  });
  const whole = middleOf(ways.map(([a, b, c]) => a + b + c));
  const legs = LEGS.map(
    (leg, nth) => `${middleOf(ways.map((way) => way[nth] ?? Infinity))} ${leg}`,
  );
  return `${whole} ms: ${legs.join(', ')}`;
}
