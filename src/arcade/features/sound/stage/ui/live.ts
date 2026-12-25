import { pick } from '@/kernel/shared/lib/collections';

import type { Samples } from '../../chip';
import type { Deck, Sounding } from '../model/deck';

/** How quickly a gain gets where it is sent, in seconds, for a cut nobody hears as a click. */
const QUICK = 0.0015;
/** Seconds after which what was cut is silent. */
const GONE = 0.015;

/** A deck that sounds through `out` as long as `context` runs, and leaves nothing behind once stopped. */
export function liveDeck(context: BaseAudioContext, out: AudioNode): Deck {
  const master = new GainNode(context);
  master.connect(out);
  const channels = new Map<number, GainNode>();
  const live = new Set<AudioBufferSourceNode>();
  const buffers = new WeakMap<Samples, AudioBuffer>();
  let isStopped = false;

  const channelOf = (channel: number): GainNode => {
    const had = channels.get(channel);
    if (had !== undefined) return had;
    const made = new GainNode(context);
    made.connect(master);
    channels.set(channel, made);
    return made;
  };

  const bufferOf = (samples: Samples): AudioBuffer => {
    const had = buffers.get(samples);
    if (had !== undefined) return had;
    const made = new AudioBuffer({
      ...pick(samples, 'length'),
      ...pick(context, 'sampleRate'),
    });
    made.copyToChannel(samples, 0);
    buffers.set(samples, made);
    return made;
  };

  const start = (samples: Samples, at: number, to: AudioNode): Sounding => {
    const buffer = bufferOf(samples);
    const source = new AudioBufferSourceNode(context, { buffer });
    const gain = new GainNode(context);
    source.connect(gain).connect(to);
    live.add(source);
    source.addEventListener('ended', () => {
      gain.disconnect();
      live.delete(source);
      if (isStopped && live.size === 0) master.disconnect();
    });
    source.start(at);
    return {
      cut: (from) => {
        gain.gain.setTargetAtTime(0, from, QUICK);
        source.stop(from + GONE);
      },
    };
  };

  return {
    playhead: () => context.currentTime,
    tune: (channel, samples, at) => start(samples, at, channelOf(channel)),
    over: (samples, at) => start(samples, at, master),
    hush: (channel, from, until) => {
      const { gain } = channelOf(channel);
      gain.cancelScheduledValues(from);
      gain.setTargetAtTime(0, from, QUICK);
      gain.setTargetAtTime(1, until, QUICK);
    },
    stop: () => {
      if (isStopped) return;
      isStopped = true;
      const now = context.currentTime;
      // A clock that stands still never says that anything has ended.
      if (live.size === 0 || context.state !== 'running') master.disconnect();
      master.gain.setTargetAtTime(0, now, QUICK * 2);
      for (const source of live) source.stop(now + GONE * 2);
    },
  };
}
