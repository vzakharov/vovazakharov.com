import { keptIn } from '@/kernel/shared/cache';
import type { Ending } from '@/kernel/shared/typings';

import type { RatedSamples, Rendering } from '@/sound/shared/signal';

import type { Follower, LetGo, Movable } from '../../bodies';
import { bufferOf } from './buffer';

export type WithContext = { context: AudioContext };

/** Where what makes its own sound plays it. */
type Speaker = WithContext & { out: AudioNode };

/** What plays all it is given from one place, which moves. */
export type Emitter = Movable<'heard'> & {
  /** Plays `said` there once, from `at` on by its context's clock. */
  sound: (said: RatedSamples, at: number) => void;
};

/** A place in the room that something else plays into, on the one strand it has. */
export type Outlet = Emitter & Speaker;

/** What goes by a clock that counts seconds. */
export type Clocked = { context: { currentTime: number } };

/** An outlet, to whatever only has it play what it is given. */
export type Mouthpiece = Emitter & Clocked;

/** One thing sounding through a mouthpiece, over at `endsAt` by its clock. */
export type Sounding = Ending & { outlet: Mouthpiece };

/** Where mouthpieces come from: none while nothing can be heard. */
export type Mouthpieces = { outlet: () => Mouthpiece | null };

/** What sounds through an outlet of its own. */
export type WithOutlet = { outlet: Outlet };

/** What a page has things heard through that sound by themselves; both null while nothing can be heard. */
export type Ears = {
  /** Straight in the ear. */
  speaker: () => Speaker | null;
  /** From a place in the room. */
  outlet: () => Outlet | null;
};

/** Where everything sounds: straight, and through the room. */
type Ends = Record<'out' | 'sends', AudioNode>;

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
  { out, sends }: Ends,
  strands: readonly Strand[],
): Follower<Strand> & { gains: ReadonlyMap<Strand, GainNode> } {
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
    gains,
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

/** An outlet in `context`, heard at `ends`. */
export function outletOf(context: AudioContext, ends: Ends): Outlet {
  const { gains, place, letGo } = followerOf(context, ends, ['heard']);
  const out = new GainNode(context);
  for (const gain of gains.values()) out.connect(gain);
  return {
    context,
    out,
    place,
    sound: ({ samples, rate }, at) => {
      const buffer = bufferOf(context, [samples], rate);
      const source = new AudioBufferSourceNode(context, { buffer });
      source.connect(out);
      source.start(at);
    },
    letGo: (tail) => {
      out.gain.setTargetAtTime(0, context.currentTime, tail / 6);
      letGo(tail);
    },
  };
}
