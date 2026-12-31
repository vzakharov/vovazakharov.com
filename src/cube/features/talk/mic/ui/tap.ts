import type { CanDispose, SampleRated } from '@/kernel/shared/typings';

import { whichMic } from '../model/which-mic';

/** What the tap is called on the audio thread. */
const TAP = 'cube-mic-tap';

/**
 * Hands on what the microphone hears in pieces of a hundredth of a second. An
 * audio worklet's module is fetched by its address and by no bundler, so its
 * few lines are kept as text and given one here.
 */
const TAP_MODULE = `
registerProcessor('${TAP}', class extends AudioWorkletProcessor {
  piece = new Float32Array(Math.ceil(sampleRate / 100));
  filled = 0;
  process([[heard]]) {
    if (heard === undefined) return true;
    for (const sample of heard) {
      this.piece[this.filled] = sample;
      this.filled += 1;
      if (this.filled < this.piece.length) continue;
      this.port.postMessage(this.piece);
      this.filled = 0;
    }
    return true;
  }
});
`;

/** What is asked of the browser: one voice near the microphone, without what the page itself plays. */
const WANTED = {
  channelCount: 1,
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
} as const satisfies MediaTrackConstraints;

/** A microphone that is open, until it is shut and the browser's light for it goes out. */
type Open = SampleRated & { shut: () => void };

/** The way sound gets from the microphone to this page. */
export type Tap = CanDispose & {
  /**
   * Opens the microphone, the browser asking its user first where it must.
   * Rejects where it is refused or there is none.
   */
  open: () => Promise<Open>;
};

/** What hears of all the microphone gives, and of its going away while open. */
type Hears = {
  onSound: (samples: Float32Array<ArrayBuffer>) => void;
  onLost: () => void;
};

/** What the microphone is heard through. */
type Tapped = { audio: AudioContext; node: AudioWorkletNode };

/** Makes it, `onSound` hearing whatever comes to it. */
async function tapped(onSound: Hears['onSound']): Promise<Tapped> {
  const audio = new AudioContext();
  const address = URL.createObjectURL(
    new Blob([TAP_MODULE], { type: 'text/javascript' }),
  );
  try {
    await audio.audioWorklet.addModule(address);
  } finally {
    URL.revokeObjectURL(address);
  }
  const node = new AudioWorkletNode(audio, TAP, {
    channelCount: 1,
    channelCountMode: 'explicit',
  });
  node.port.addEventListener(
    'message',
    ({ data }: MessageEvent<Float32Array<ArrayBuffer>>) => {
      onSound(data);
    },
  );
  node.port.start();
  // It gives out silence; what leads nowhere is not run by every browser.
  node.connect(audio.destination);
  return { audio, node };
}

export function tap({ onSound, onLost }: Hears): Tap {
  /** Made at the first hold, before which a browser would not let it run. */
  let ready: Promise<Tapped> | null = null;

  /** Has the microphone's `stream` heard, until it is shut. */
  const heard = async (
    { audio, node }: Tapped,
    stream: MediaStream,
  ): Promise<Open> => {
    const tracks = stream.getTracks();
    const stop = (): void => {
      for (const track of tracks) {
        track.removeEventListener('ended', onLost);
        track.stop();
      }
    };
    try {
      await audio.resume();
      const source = audio.createMediaStreamSource(stream);
      source.connect(node);
      for (const track of tracks) track.addEventListener('ended', onLost);
      const { sampleRate } = audio;
      return {
        sampleRate,
        shut: () => {
          stop();
          source.disconnect();
          audio.suspend().catch(reportError);
        },
      };
    } catch (error) {
      stop();
      throw error;
    }
  };

  return {
    open: async () => {
      // Off a page that is not served securely there is no such thing.
      if (!('mediaDevices' in navigator)) {
        throw new DOMException('No microphones here', 'NotFoundError');
      }
      ready ??= tapped(onSound).catch((error: unknown) => {
        // The next hold makes it anew.
        ready = null;
        throw error;
      });
      const made = await ready;
      const { mediaDevices } = navigator;
      const named = whichMic(await mediaDevices.enumerateDevices());
      const stream = await mediaDevices.getUserMedia({
        audio: { ...WANTED, ...named },
      });
      return heard(made, stream);
    },
    dispose: () => {
      ready?.then(async ({ audio }) => audio.close()).catch(reportError);
    },
  };
}
