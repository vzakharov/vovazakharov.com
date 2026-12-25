import type { CanDispose } from '@/kernel/shared/typings';

import type { Heard } from '@/arcade/widgets/machine';

/** What the page is heard through. */
export type Speaker = CanDispose & {
  /** Where to sound; null until somebody has pressed something. */
  heard: () => Heard;
  mute: (isMuted: boolean) => void;
};

type Session = { type: 'playback' | 'ambient' };

/** Seconds the sound takes to come and go, so that neither clicks. */
const FADE = 0.03;

/**
 * The page's one audio context, silent while the page is hidden. A browser may
 * let it sound only from within a press itself, so every press asks.
 */
export function speakerFor(startsMuted: boolean): Speaker {
  const listening = new AbortController();
  const { signal } = listening;
  let isMuted = startsMuted;
  let sound: { context: AudioContext; out: GainNode } | null = null;

  /** A phone's silent switch is for its ringing, not for a game somebody plays. */
  const claim = (): void => {
    const { audioSession } = navigator as { audioSession?: Session };
    if (audioSession !== undefined) {
      audioSession.type = isMuted ? 'ambient' : 'playback';
    }
  };
  const wake = (): void => {
    if (document.hidden) return;
    if (sound === null) {
      claim();
      const context = new AudioContext();
      const out = new GainNode(context, { gain: isMuted ? 0 : 1 });
      out.connect(context.destination);
      sound = { context, out };
    }
    const { context } = sound;
    if (context.state !== 'running') void context.resume();
  };
  for (const press of ['pointerdown', 'pointerup', 'keydown'] as const) {
    document.addEventListener(press, wake, { signal, capture: true });
  }
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) void sound?.context.suspend();
      else void sound?.context.resume();
    },
    { signal },
  );

  return {
    heard: () => sound,
    mute: (next) => {
      isMuted = next;
      claim();
      if (sound === null) return;
      const { context, out } = sound;
      out.gain.setTargetAtTime(next ? 0 : 1, context.currentTime, FADE);
    },
    dispose: () => {
      listening.abort();
      void sound?.context.close();
      sound = null;
    },
  };
}
