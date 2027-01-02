import { keptIn } from '@/kernel/shared/cache';
import type { CanDispose } from '@/kernel/shared/typings';

import { pathHash } from '@/dice/shared/roll';

import type { Sound } from '@/cube/shared/lib/acoustics';

import { type Beds, bedsOf } from '../../beds';
import type { Following, LetGo } from '../../bodies';
import { type Mix, samplesOf, type SoundCue, voicedOf } from '../../cues';
import { piecework } from '../../dsp';
import { type OutsideMix, SOUND_LAYERS } from '../../outdoors';
import { air, hum, impulse, ROOM_LEVELS } from '../model/tone';
import { bufferOf } from './buffer';
import { type Ears, followerOf, outletOf, type WithContext } from './follower';
import { type Outdoors, outdoorsOf } from './outdoors';

/** How `play` places its samples; what is left out is full, centred and dry. */
type Played = Partial<Mix>;

/** Everything heard in the cube but speech. */
type Soundscape = CanDispose &
  Following &
  Ears & {
    /** From a user gesture: makes the audio context, or resumes it. */
    unlock: () => void;
    /**
     * The floor's sound and the body's scale on it. A different sound
     * crossfades the room tone and its reverb over a second; the same one is
     * free, so a frame may call this.
     */
    setPlace: (sound: Sound, scale: number) => void;
    /** Whether the ear is under water, where all of it is dull; free where nothing changes. */
    submerge: (isUnder: boolean) => void;
    /** Whether a cue played now is heard. */
    isHeard: () => boolean;
    /**
     * Heard only once unlocked: a cue belongs to its moment and is not kept.
     * `into` is how many seconds of it went by before the ear came. What lets
     * it go before its end, where it is heard.
     */
    cue: (cue: SoundCue, into?: number) => LetGo | null;
    /**
     * What is heard of the outside, `seconds` into the hour, or null where none
     * of it is. A frame may call this; the first call that is not null starts
     * making the outside's loops, a little a frame, sounding or not.
     */
    setOutside: (mix: OutsideMix | null, seconds: number) => void;
    /** Samples made elsewhere — the voice's — through this room. */
    play: (samples: Float32Array, sampleRate: number, how?: Played) => void;
  };

/** Seconds the room tone takes to close most of the way to a hush. */
const HUSH_EASE = 0.3;

/** The pitch over which nothing comes to an ear, in air and under water, and the seconds it takes to go most of the way from one to the other. */
const HEARS_TO = { air: 20_000, water: 620 };
const SUBMERGES_IN = 0.07;

/** Seconds a change of place takes. */
const CROSSFADE = 1;

/** A place's room tone and reverb, sounding. */
type Place = {
  /** What plays through this room's reverb. */
  send: AudioNode;
  level: GainNode;
  /** The room tone alone, which a hush takes down. */
  tone: GainNode;
  loops: AudioBufferSourceNode[];
};

type Rig = WithContext & {
  master: GainNode;
  /** What all of it goes through on its way to the ear. */
  ear: BiquadFilterNode;
  /** What goes from here goes through the reverb of whichever place is on. */
  sends: GainNode;
  /** The share of the room tone left sounding. */
  toneLeft: number;
  place: Place | undefined;
};

/** The dice every sound's seed is drawn from. */
const word = pathHash('0');

/** The air's loop, one for every place a context sounds: only its level differs. */
const airs = new WeakMap<BaseAudioContext, AudioBuffer>();

const airOf = (context: BaseAudioContext): AudioBuffer =>
  keptIn(airs, context, () =>
    bufferOf(
      context,
      [air(word('air'), context.sampleRate)],
      context.sampleRate,
    ),
  );

function loopInto(
  context: BaseAudioContext,
  buffer: AudioBuffer,
  level: number,
  out: AudioNode,
): AudioBufferSourceNode {
  const source = new AudioBufferSourceNode(context, { buffer, loop: true });
  const gain = new GainNode(context, { gain: level });
  source.connect(gain).connect(out);
  source.start();
  return source;
}

/** `sound`'s room, silent until its level is raised. */
function placeOf(
  { context, master, sends, toneLeft }: Rig,
  sound: Sound,
): Place {
  const rate = context.sampleRate;
  const level = new GainNode(context, { gain: 0 });
  level.connect(master);
  const reverb = new ConvolverNode(context, {
    // Each ear its own tail, so the room has width.
    buffer: bufferOf(
      context,
      ['left', 'right'].map((ear) =>
        impulse(sound.echo, word(`echo/${sound.echo}/${ear}`), rate),
      ),
      rate,
    ),
  });
  const returned = new GainNode(context, { gain: ROOM_LEVELS.reverb });
  reverb.connect(returned).connect(level);
  sends.connect(reverb);
  const tone = new GainNode(context, { gain: toneLeft });
  tone.connect(level);
  const toned = new GainNode(context, { gain: ROOM_LEVELS.toneReverb });
  tone.connect(toned).connect(reverb);
  const loops = [
    loopInto(context, airOf(context), ROOM_LEVELS.air * sound.air, tone),
  ];
  if (sound.hum > 0) {
    loops.push(
      loopInto(
        context,
        bufferOf(
          context,
          [hum(sound.hum, word(`hum/${sound.hum}`), rate)],
          rate,
        ),
        ROOM_LEVELS.hum,
        tone,
      ),
    );
  }
  return { send: reverb, level, tone, loops };
}

function fade({ context }: Rig, place: Place, to: number): void {
  const now = context.currentTime;
  place.level.gain.setValueAtTime(place.level.gain.value, now);
  place.level.gain.linearRampToValueAtTime(to, now + CROSSFADE);
}

/** Fades `place` out and lets it go once it is silent. */
function retire(rig: Rig, place: Place): void {
  fade(rig, place, 0);
  const [first] = place.loops;
  first?.addEventListener('ended', () => {
    place.level.disconnect();
    rig.sends.disconnect(place.send);
  });
  for (const loop of place.loops) {
    loop.stop(rig.context.currentTime + CROSSFADE);
  }
}

const sameTone = (a: Sound, b: Sound): boolean =>
  a.hum === b.hum && a.air === b.air && a.echo === b.echo;

/**
 * The cube's sound: a room tone that follows the place, and cues played into
 * it. Browser only, and silent until `unlock`; where there is no Web Audio it
 * stays silent and nothing else changes.
 */
export function createSoundscape(): Soundscape {
  let rig: Rig | undefined;
  let here: Sound | undefined;
  let size = 1;
  let isSubmerged = false;
  let cues = 0;
  const works = piecework();
  let beds: Beds | undefined;
  let outdoors: Outdoors | undefined;

  function settle(): void {
    if (rig === undefined || here === undefined) return;
    const old = rig.place;
    if (old !== undefined) retire(rig, old);
    rig.place = placeOf(rig, here);
    fade(rig, rig.place, 1);
  }

  function emit(
    samples: Float32Array,
    rate: number,
    { loudness = 1, stereo = 0, reverb = 0, spatial }: Played,
    playbackRate = 1,
    into = 0,
  ): LetGo | null {
    if (rig?.context.state !== 'running') return null;
    const { context, master, sends } = rig;
    const source = new AudioBufferSourceNode(context, {
      buffer: bufferOf(context, [samples], rate),
      playbackRate,
    });
    let placed: AudioNode;
    if (spatial === undefined) {
      placed = source.connect(new StereoPannerNode(context, { pan: stereo }));
    } else {
      const [positionX, positionY, positionZ] = spatial.position;
      const direct = spatial.muffled
        ? source.connect(
            new BiquadFilterNode(context, {
              type: 'lowpass',
              frequency: 1200,
              Q: -3,
            }),
          )
        : source;
      // The mix already accounts for distance. HRTF adds direction alone.
      placed = direct.connect(
        new PannerNode(context, {
          panningModel: 'HRTF',
          rolloffFactor: 0,
          positionX,
          positionY,
          positionZ,
        }),
      );
    }
    const dry = new GainNode(context, { gain: loudness });
    placed.connect(dry).connect(master);
    const wet = new GainNode(context, { gain: loudness * reverb });
    placed.connect(wet).connect(sends);
    source.addEventListener('ended', () => {
      dry.disconnect();
      wet.disconnect();
    });
    source.start(0, into * playbackRate);
    return (tail) => {
      const now = context.currentTime;
      for (const { gain } of [dry, wet]) gain.setTargetAtTime(0, now, tail / 6);
      source.stop(now + tail);
    };
  }

  const isHeard = (): boolean =>
    rig?.context.state === 'running' && here !== undefined;

  const follow: Following['follow'] = (strands) => {
    if (rig?.context.state !== 'running') return null;
    const { context, master, sends } = rig;
    return followerOf(context, { out: master, sends }, strands);
  };

  return {
    isHeard,
    follow,
    speaker() {
      if (rig?.context.state !== 'running') return null;
      const { context, master } = rig;
      return { context, out: master };
    },
    outlet() {
      if (rig?.context.state !== 'running') return null;
      const { context, master, sends } = rig;
      return outletOf(context, { out: master, sends });
    },
    unlock() {
      if (rig === undefined) {
        if (typeof AudioContext === 'undefined') return;
        const context = new AudioContext();
        const master = new GainNode(context, { gain: ROOM_LEVELS.mix });
        const ear = new BiquadFilterNode(context, {
          type: 'lowpass',
          frequency: isSubmerged ? HEARS_TO.water : HEARS_TO.air,
          Q: -3,
        });
        // A landing over a ring over the hum stays under full scale.
        master
          .connect(ear)
          .connect(
            new DynamicsCompressorNode(context, {
              threshold: -14,
              knee: 12,
              ratio: 4,
              attack: 0.004,
              release: 0.2,
            }),
          )
          .connect(context.destination);
        rig = {
          context,
          master,
          ear,
          sends: new GainNode(context),
          toneLeft: 1,
          place: undefined,
        };
        settle();
      }
      const { context } = rig;
      context.resume().catch((error: unknown) => {
        // Left before the browser let it sound.
        if (context.state !== 'closed') reportError(error);
      });
    },
    setPlace(sound, scale) {
      size = scale;
      const moved = here === undefined || !sameTone(here, sound);
      here = sound;
      if (moved) settle();
    },
    submerge(isUnder) {
      if (isSubmerged === isUnder) return;
      isSubmerged = isUnder;
      if (rig === undefined) return;
      const { context, ear } = rig;
      const to = isUnder ? HEARS_TO.water : HEARS_TO.air;
      ear.frequency.setTargetAtTime(to, context.currentTime, SUBMERGES_IN);
    },
    cue(cue, into = 0) {
      if (rig?.context.state !== 'running' || here === undefined) return null;
      // A room's sound comes with its seed; the body's own are numbered.
      const seed =
        'seed' in cue ? cue.seed : word(`${cue.kind}/${(cues += 1)}`);
      const rate = rig.context.sampleRate;
      const { playbackRate, ...mix } = voicedOf(cue, size);
      const samples = samplesOf(cue, here.footing, seed, rate);
      return emit(samples, rate, mix, playbackRate, into);
    },
    setOutside(mix, seconds) {
      if (mix === null) {
        outdoors?.stop();
        outdoors = undefined;
        return;
      }
      if (beds === undefined) {
        beds = bedsOf(word);
        // In the layers' order, so the surf is ready first.
        for (const layer of SOUND_LAYERS) {
          for (const loop of beds[layer]) works.add(loop);
        }
      }
      if (rig?.context.state !== 'running') return;
      outdoors ??= outdoorsOf(rig.context, rig.master, beds);
      outdoors.set(mix, seconds);
    },
    play(samples, sampleRate, how = {}) {
      emit(samples, sampleRate, how);
    },
    hush(left) {
      if (rig === undefined || rig.toneLeft === left) return;
      rig.toneLeft = left;
      const { context, place } = rig;
      place?.tone.gain.setTargetAtTime(left, context.currentTime, HUSH_EASE);
    },
    dispose() {
      works.stop();
      rig?.context.close().catch(reportError);
      rig = undefined;
    },
  };
}
