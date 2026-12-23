import { keptIn } from '@/kernel/shared/cache';

import type { Rendering } from '@/cube/shared/lib/rendering';

import type { Follower, LetGo } from '../../bodies';
import { bufferOf } from './buffer';

/** Seconds a source takes to close most of the way to a new place or level. */
const FOLLOWS = 0.04;

/** Looped and repeated sounds share their buffers. */
const buffers = new WeakMap<Float32Array, AudioBuffer>();

const bufferFor = (
  context: BaseAudioContext,
  { samples, rate }: Rendering,
): AudioBuffer =>
  keptIn(buffers, samples, () => bufferOf(context, [samples], rate));

/** A moving source in `context`, heard at `out` and, through the room, at `sends`. */
export function followerOf<Strand extends string>(
  context: BaseAudioContext,
  { out, sends }: Record<'out' | 'sends', AudioNode>,
  strands: readonly Strand[],
): Follower<Strand> {
  const wall = new BiquadFilterNode(context, { type: 'lowpass', Q: -3 });
  // The levels already account for distance. HRTF adds direction alone.
  const panner = new PannerNode(context, {
    panningModel: 'HRTF',
    rolloffFactor: 0,
  });
  const dry = new GainNode(context, { gain: 1 });
  const wet = new GainNode(context, { gain: 0 });
  wall.connect(panner);
  panner.connect(dry).connect(out);
  panner.connect(wet).connect(sends);
  const gains = new Map(
    strands.map((strand) => {
      const gain = new GainNode(context, { gain: 0 });
      gain.connect(wall);
      return [strand, gain];
    }),
  );
  const sounding = new Set<LetGo>();
  let placed = false;

  const ease = (param: AudioParam, to: number): void => {
    // The first placing is where it is, not somewhere it comes from.
    if (placed) param.setTargetAtTime(to, context.currentTime, FOLLOWS);
    else param.setValueAtTime(to, context.currentTime);
  };

  return {
    place: ({ position: [x, y, z], dulledAt, reverb, levels }) => {
      ease(panner.positionX, x);
      ease(panner.positionY, y);
      ease(panner.positionZ, z);
      ease(wall.frequency, dulledAt);
      ease(wet.gain, reverb);
      for (const [strand, { gain }] of gains) ease(gain, levels[strand]);
      placed = true;
    },
    play: (strand, sound, { after = 0, into = 0, loop = false } = {}) => {
      const source = new AudioBufferSourceNode(context, {
        buffer: bufferFor(context, sound),
        loop,
      });
      const held = new GainNode(context, { gain: 1 });
      const gain = gains.get(strand);
      if (gain !== undefined) source.connect(held).connect(gain);
      const letGo: LetGo = (tail) => {
        const now = context.currentTime;
        held.gain.setTargetAtTime(0, now, tail / 6);
        source.stop(now + tail);
        sounding.delete(letGo);
      };
      sounding.add(letGo);
      source.addEventListener('ended', () => {
        sounding.delete(letGo);
        held.disconnect();
      });
      source.start(context.currentTime + after, into);
      return letGo;
    },
    letGo: (tail) => {
      for (const letGo of sounding) letGo(tail);
      setTimeout(() => {
        dry.disconnect();
        wet.disconnect();
      }, tail * 1000);
    },
  };
}
