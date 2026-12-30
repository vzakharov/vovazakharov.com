import { TALK, type Talking } from '@/cube/shared/backend-protocol';

import { listening } from '../../listening';
import { HEARD_AT, HEARD_HOP, slowing } from '../../spectrum';
import { writing } from '../../writing';

/** What a page hands to whoever writes for it, over one press of the key. */
export type Dictated =
  /** The microphone is open, at so many samples a second. */
  | { part: 'begin'; sampleRate: number }
  | { part: 'sound'; samples: Float32Array }
  | { part: 'end' };

/** Frames between one message and the next: the socket takes thirty in a second, and a body on the move says ten. */
const GATHERED = 8;

/** Seconds of silence that bring out the last of what was said. */
const TRAILS = 0.2;

/** Writes down what one player says: what a page tells the world, by what it is dictated. */
export function scribe(): (dictated: Dictated) => Talking[] {
  const listener = listening();
  const writer = writing();
  let slow = slowing(HEARD_AT);
  let gathered: Extract<Talking, { talk: 'signs' }>['signs'] = [];
  /** Samples heard in this press, and the frame its last message went out in. */
  let heard = 0;
  let sentAt = 0;

  const frame = (): number =>
    Math.min(TALK.longest, Math.floor(heard / HEARD_HOP));

  const send = (): Talking[] => {
    if (gathered.length === 0) return [];
    const signs = gathered;
    gathered = [];
    sentAt = frame();
    return [{ talk: 'signs', signs }];
  };

  const end = (): Talking[] => {
    const at = frame();
    const trailing = new Float32Array(TRAILS * HEARD_AT);
    gathered.push(...writer.write(listener.hear(trailing)), ...writer.end());
    gathered = gathered.filter((sign) => sign.at < at);
    return [...send(), { talk: 'hush', at }];
  };

  return (dictated) => {
    switch (dictated.part) {
      case 'begin': {
        slow = slowing(dictated.sampleRate);
        listener.begin();
        writer.begin();
        gathered = [];
        heard = 0;
        sentAt = 0;
        return [];
      }
      case 'sound': {
        const samples = slow(dictated.samples);
        heard += samples.length;
        gathered.push(...writer.write(listener.hear(samples)));
        return frame() - sentAt < GATHERED ? [] : send();
      }
      case 'end': {
        return end();
      }
      default: {
        throw new TypeError(
          `Not a part of a press: ${String(dictated satisfies never)}`,
        );
      }
    }
  };
}
