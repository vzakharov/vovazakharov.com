import type { CanDispose } from '@/kernel/shared/typings';

import type { Heard } from '@/arcade/widgets/machine';

/** What the page is heard through. */
export type Speaker = CanDispose & {
  /** Where to sound; null until somebody has pressed something. */
  heard: () => Heard;
  mute: (isMuted: boolean) => void;
};

type Session = { type: string };

const isSession = (value: unknown): value is Session =>
  typeof value === 'object' && value !== null && 'type' in value;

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
    if ('audioSession' in navigator && isSession(navigator.audioSession)) {
      navigator.audioSession.type = isMuted ? 'ambient' : 'playback';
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
    if (context.state !== 'running') context.resume().catch(reportError);
  };
  for (const press of ['pointerdown', 'pointerup', 'keydown'] as const) {
    document.addEventListener(press, wake, { signal, capture: true });
  }
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) sound?.context.suspend().catch(reportError);
      else sound?.context.resume().catch(reportError);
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
      sound?.context.close().catch(reportError);
      sound = null;
    },
  };
}
