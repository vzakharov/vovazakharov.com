import type { CanDispose } from '@/kernel/shared/typings';

import type { Loud } from '@/sound/shared/signal';

import { bufferOf, type Dulled, type Ears } from '@/cube/features/sound';

import type { WithSongs } from '../../songs';
import { type Stereo, tapeMade } from '../../tape';
import { type Piece, PIECE_LASTS, wantedAt } from '../lib/pieces';
import { hall } from '../lib/room';

/** A night's songs, and how many seconds into it it is. */
export type Tuned = WithSongs & { second: number };

/** What plays, and how loud and how dull it is where it is heard. */
type Music = Loud & Dulled & Tuned;

type Jukebox = CanDispose & {
  /** A frame's music, null for none; the same second of it wherever it is heard from. A frame may call this. */
  hear: (music: Music | null) => void;
};

/** How loud music is at its loudest, beside everything else that is heard. */
const LEVEL = 0.5;

/** How much of it is the hall it is played in, and hertz under which that leaves it alone. */
const HALL = 0.3;
const HALL_OVER = 240;

/** Seconds a change of loudness takes, most of the way, and seconds a silence is waited for. */
const EASES_IN = 0.25;
const GOES = 1.2;

/** Seconds a song may be off the world's clock before it is begun again where it should be. */
const LOST = 0.12;

/** Seconds ahead that whatever is begun in the middle is begun. */
const SOON = 0.03;

type Speaker = NonNullable<ReturnType<Ears['speaker']>>;

/** What music goes through on its way to a speaker: the walls between, then the room it is heard in. */
type Desk = { fader: GainNode; walls: BiquadFilterNode };

function deskAt({ context, out }: Speaker): Desk {
  const fader = new GainNode(context, { gain: 0 });
  const walls = new BiquadFilterNode(context, { type: 'lowpass', Q: 0 });
  fader.connect(walls).connect(out);
  const over = new BiquadFilterNode(context, {
    type: 'highpass',
    frequency: HALL_OVER,
  });
  const ears = [hall(11, context.sampleRate), hall(23, context.sampleRate)];
  const buffer = bufferOf(context, ears, context.sampleRate);
  const room = new ConvolverNode(context, {
    buffer,
    disableNormalization: true,
  });
  const returned = new GainNode(context, { gain: HALL });
  walls.connect(over).connect(room).connect(returned).connect(out);
  return { fader, walls };
}

/** What is sounding, by its piece, and for each song the second of the context that its night began at, by the clock it was begun by. */
type Playing = {
  dusks: Map<string, number>;
  sources: Map<string, AudioBufferSourceNode>;
};

/**
 * Plays a night's songs through `speaker` in step with the world's clock, made
 * by a worker a few seconds before they are due; one come to in the middle is
 * heard from there. Browser only.
 */
export function createJukebox({ speaker }: Ears): Jukebox {
  const made = new Map<string, Stereo>();
  const asked = new Set<string>();
  let desk: Desk | null = null;
  let playing: Playing | null = null;
  let quietSince: number | null = null;

  const make = async (piece: Piece, rate: number): Promise<void> => {
    const { key, tune, nthPiece } = piece;
    const count = PIECE_LASTS * rate;
    const fromSample = nthPiece * count;
    made.set(key, await tapeMade({ key, song: tune, rate, fromSample, count }));
    asked.delete(key);
  };

  const stop = (): void => {
    for (const source of playing?.sources.values() ?? []) source.stop();
    playing = null;
  };

  const sound = (
    { context }: Speaker,
    fader: GainNode,
    { songs, second }: Tuned,
  ): void => {
    const rate = context.sampleRate;
    const wanted = wantedAt(songs, second);
    const keys = new Set(wanted.map(({ key }) => key));
    for (const key of made.keys()) if (!keys.has(key)) made.delete(key);
    const dusk = context.currentTime - second;
    const goes = playing?.dusks.get(wanted[0]?.tune.number ?? '') ?? dusk;
    if (Math.abs(goes - dusk) > LOST) stop();
    playing ??= { dusks: new Map(), sources: new Map() };
    const { dusks, sources } = playing;
    for (const piece of wanted) {
      const { key, opensAt, tune } = piece;
      if (sources.has(key)) continue;
      const samples = made.get(key);
      if (samples === undefined) {
        if (asked.has(key)) continue;
        asked.add(key);
        make(piece, rate).catch(reportError);
        continue;
      }
      // A song keeps the clock it was begun by, for its pieces to meet.
      const began = dusks.get(tune.number) ?? dusk;
      dusks.set(tune.number, began);
      const buffer = bufferOf(context, samples, rate);
      const source = new AudioBufferSourceNode(context, { buffer });
      source.connect(fader);
      const due = Math.round((began + opensAt) * rate) / rate;
      const soon = context.currentTime + SOON;
      if (due >= soon) source.start(due);
      else source.start(soon, Math.min(PIECE_LASTS, soon - due));
      sources.set(key, source);
      source.addEventListener('ended', () => {
        source.disconnect();
        sources.delete(key);
      });
    }
  };

  return {
    hear: (music) => {
      const through = speaker();
      if (through === null) return;
      const { context } = through;
      const now = context.currentTime;
      desk ??= deskAt(through);
      const { fader, walls } = desk;
      const loud = music === null ? 0 : music.loudness * LEVEL;
      fader.gain.setTargetAtTime(loud, now, EASES_IN);
      if (music !== null) {
        quietSince = null;
        walls.frequency.setTargetAtTime(music.dulledAt, now, EASES_IN);
        sound(through, fader, music);
        return;
      }
      if (playing === null) return;
      quietSince ??= now;
      if (now - quietSince > GOES) stop();
    },
    dispose: () => {
      stop();
      desk?.walls.disconnect();
      made.clear();
    },
  };
}
