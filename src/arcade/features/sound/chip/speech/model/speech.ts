import type { Rolls } from '@/arcade/shared/rolls';
import type { Stepped } from '@/arcade/shared/steps';

import { boxed, type Chip, type Samples } from '../../board';
import {
  ONSETS,
  type Phone,
  type PhoneName,
  PHONES,
  RHYMES,
  SPELLINGS,
} from '../config/phones';
import { throat } from '../lib/throat';

/** Samples a second a speaking chip makes, and how many levels one can have. */
const CRUDE = 8000;
const CRUDE_LEVELS = 24;

/** Frames of speech a second, and how many of them are made at a time. */
const FRAMES = 100;
const AT_ONCE = 16;

/** How a machine talks. */
export type Speaker = {
  /** Hertz of its voice, which hardly moves. */
  voicedAt: number;
  /** How long it takes over everything, 1 being as long as people do. */
  drawl: number;
};

export const speakerOf = (rolls: Rolls): Speaker => ({
  voicedAt: 74 + 70 * rolls.share('hz'),
  drawl: 0.9 + 0.5 * rolls.share('slow'),
});

/** `text` read letter by letter, as a machine reads. */
function phonesOf(text: string): PhoneName[] {
  const letters = text
    .toLowerCase()
    .replaceAll(/[^a-z ]/gu, ' ')
    .trim();
  const phones: PhoneName[] = [];
  let at = 0;
  while (at < letters.length) {
    const rest = letters.slice(at);
    const isSilent = at > 1 && /^e( |$)/u.test(rest);
    const found = SPELLINGS.find(([spelt]) => rest.startsWith(spelt));
    if (found !== undefined && !isSilent) phones.push(...found[1]);
    at += found === undefined || isSilent ? 1 : found[0].length;
  }
  return phones;
}

/** A word or two that nobody has a meaning for. */
export const babble = (rolls: Rolls): string =>
  Array.from({ length: rolls.whole('words', 1, 2) }, (_, word) =>
    Array.from(
      { length: rolls.whole(`long/${String(word)}`, 2, 3) },
      (__, n) => {
        const of = rolls.under(`${String(word)}/${String(n)}`);
        return of.among('onset', ONSETS) + of.among('rhyme', RHYMES);
      },
    ).join(''),
  ).join(' ');

/** What each frame of speech rings at and is made of, going over from each phone to the next. */
function framesOf(phones: readonly PhoneName[], slow: number): Phone[] {
  const all = phones.map((name) => PHONES[name]);
  return all.flatMap((phone, n) => {
    const next: Phone = all[n + 1] ?? { ...phone, voice: 0, hissing: 0 };
    const count = Math.max(2, Math.round(phone.hundredths * slow));
    return Array.from({ length: count }, (_, frame): Phone => {
      // The mouth is on its way for the last third of a sound.
      const share = Math.max(0, (3 * frame) / count - 2);
      const over = (from: number, to: number) => from + (to - from) * share;
      const [one, two, three] = phone.rings;
      return {
        rings: [
          over(one, next.rings[0]),
          over(two, next.rings[1]),
          over(three, next.rings[2]),
        ],
        voice: over(phone.voice, next.voice),
        hissing: over(phone.hissing, next.hissing),
        hundredths: 1,
      };
    });
  });
}

/** `text` said by `speaker` out of `chip`'s cabinet at `rate`, about full scale. */
export function* spoken(
  { housing }: Chip,
  { voicedAt, drawl }: Speaker,
  text: string,
  rate: number,
): Stepped<Samples> {
  const frames = framesOf(phonesOf(text), drawl);
  const each = CRUDE / FRAMES;
  const crude = new Float32Array(frames.length * each);
  let phase = 0;
  let bits = 0x5a_5a;
  // Broader the higher they ring, as a mouth does.
  const throats = [70, 110, 170].map((wide) => throat(wide, CRUDE));
  for (const [n, { rings, voice, hissing: hiss }] of frames.entries()) {
    const falls = 1 - (0.12 * n) / frames.length;
    for (let i = 0; i < each; i += 1) {
      phase += (voicedAt * falls) / CRUDE;
      const isPulse = phase >= 1;
      if (isPulse) phase -= 1;
      const fed = (bits ^ (bits >> 1)) & 1;
      bits = (bits >> 1) | (fed << 14);
      const source =
        voice * (isPulse ? 6 : -0.08) + hiss * ((bits & 1) * 2 - 1);
      let sample = 0;
      for (const [nth, ring] of throats.entries()) {
        sample += (ring(source, rings[nth] ?? 0) * 3) / (3 + nth);
      }
      crude[n * each + i] = Math.max(-1, Math.min(1, sample));
    }
    if (n % AT_ONCE === AT_ONCE - 1) yield;
  }
  const samples = new Float32Array(
    Math.ceil(((crude.length + CRUDE * 0.05) * rate) / CRUDE),
  );
  for (let i = 0; i < samples.length; i += 1) {
    const sample = crude[Math.floor((i * CRUDE) / rate)] ?? 0;
    samples[i] = Math.round(sample * CRUDE_LEVELS) / CRUDE_LEVELS;
  }
  yield;
  return boxed(samples, housing, rate);
}
