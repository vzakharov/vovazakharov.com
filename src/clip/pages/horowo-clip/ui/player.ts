import type { Ranged } from '@/kernel/shared/typings';

import { type ClipFilmHook, FILM_HOOK } from '@/clip/shared/film';
import { INK_PALETTE } from '@/clip/shared/ink';
import { filmTime, SONG_SECONDS } from '@/clip/shared/score';

import { fitFrame, type PlayerMode, type StageFit } from '../lib/stage-fit';
import { base64, wav } from '../lib/wav';
import type { Cut } from './cuts';
import { type Hush, identSound, renderedIdent } from './ident-sound';
import { PLACEHOLDER_PALETTE } from './palette-placeholder';

/** The scrub bar's height, and the strip over it a click seeks in, in CSS pixels. */
const SCRUB_HEIGHT = 4;
const SCRUB_REACH = 28;

/**
 * Plays `cut` on `canvas`, which covers the viewport, against the song at
 * `audio`: the cut's frame letterboxed in it at the device's pixel density,
 * drawing code in the frame's units. Returns what stops it.
 */
export function mountPlayer(
  canvas: HTMLCanvasElement,
  mode: PlayerMode,
  cut: Cut,
  audio: string,
): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D context for the clip');
  let fit: StageFit = fitFrame(cut.frame, 1, 1);
  let ratio = 1;

  const paint = (t: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = INK_PALETTE.ink;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    const scale = fit.scale * ratio;
    ctx.setTransform(
      scale,
      0,
      0,
      scale,
      fit.corner.x * ratio,
      fit.corner.y * ratio,
    );
    cut.paint(ctx, t);
    ctx.restore();
  };

  const resize = () => {
    ratio = globalThis.devicePixelRatio || 1;
    canvas.width = Math.round(globalThis.innerWidth * ratio);
    canvas.height = Math.round(globalThis.innerHeight * ratio);
    fit = fitFrame(cut.frame, globalThis.innerWidth, globalThis.innerHeight);
  };
  resize();

  if (mode.kind === 'still') {
    const still = () => {
      resize();
      paint(mode.t);
    };
    still();
    globalThis.addEventListener('resize', still);
    return () => {
      globalThis.removeEventListener('resize', still);
    };
  }

  if (mode.kind === 'film') {
    const hook: ClipFilmHook = {
      ready: async () => {
        await document.fonts.ready;
        resize();
        return true;
      },
      draw: (t) => {
        paint(t);
        return true;
      },
      sound: async () => base64(wav(await renderedIdent())),
    };
    Object.assign(globalThis, { [FILM_HOOK]: hook });
    return () => {
      Reflect.deleteProperty(globalThis, FILM_HOOK);
    };
  }

  return play(canvas, ctx, paint, resize, audio, cut.span);
}

/** The scrub bar and, while paused, a play mark, drawn over the stage in CSS pixels. */
function chrome(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  share: number,
  paused: boolean,
): void {
  const ratio = globalThis.devicePixelRatio || 1;
  const width = canvas.width / ratio;
  const height = canvas.height / ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = PLACEHOLDER_PALETTE.track;
  ctx.fillRect(0, height - SCRUB_HEIGHT, width, SCRUB_HEIGHT);
  ctx.fillStyle = PLACEHOLDER_PALETTE.played;
  ctx.fillRect(0, height - SCRUB_HEIGHT, width * share, SCRUB_HEIGHT);
  if (!paused) return;
  const size = Math.min(width, height) / 10;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.moveTo(width / 2 - size / 2, height / 2 - size / 2);
  ctx.lineTo(width / 2 + size / 2, height / 2);
  ctx.lineTo(width / 2 - size / 2, height / 2 + size / 2);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** Runs `task`, an abort being a pause that landed before it finished. */
function settle(task: Promise<void>): void {
  task.catch((error: unknown) => {
    if (error instanceof DOMException && error.name === 'AbortError') return;
    throw error;
  });
}

/**
 * Plays the clip over `span`, in song time, and draws it at its song time on
 * every animation frame: the song's own clock leads while it plays, and
 * outside it — the pre-roll before its first note, the post-roll after its
 * end — a clock of the player's own runs, the pre-roll's sound with it. A
 * span closing inside the song cuts the song off there.
 */
function play(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  paint: (t: number) => void,
  resize: () => void,
  url: string,
  { from: opens, to: closes }: Ranged,
): () => void {
  const audio = new Audio(url);
  audio.preload = 'auto';
  const length = () =>
    Number.isFinite(audio.duration) ? audio.duration : SONG_SECONDS;
  // Outside the song: the time held at `heldAt`, running from
  // `runningSince` (a `performance.now()`) while `running`.
  let outside = true;
  let heldAt = opens;
  let runningSince = 0;
  let running = false;
  // Made on the first play, which a gesture starts, as a browser requires.
  let sound: AudioContext | undefined;
  let hush: Hush | undefined;

  const quiet = () => {
    hush?.();
    hush = undefined;
  };
  /** Holds the own clock at `t`, running or not, its sound following it. */
  const hold = (t: number, run: boolean) => {
    heldAt = t;
    runningSince = performance.now();
    running = run;
    quiet();
    if (!run || t >= 0) return;
    sound ??= new AudioContext();
    if (sound.state === 'suspended') settle(sound.resume());
    hush = identSound(sound, sound.currentTime, filmTime(t));
  };
  const own = () =>
    running ? heldAt + (performance.now() - runningSince) / 1000 : heldAt;

  const now = (): number => {
    const songEnd = () => Math.min(length(), closes);
    if (!outside) {
      if (!audio.ended && audio.currentTime < closes) return audio.currentTime;
      outside = true;
      audio.pause();
      hold(songEnd(), true);
    }
    const t = own();
    // Held inside the song before a first play, it waits for the play: the
    // song's clock takes over only once the own clock runs into it, and the
    // song knows its length — a seek before that lands at its start.
    const seekable = audio.readyState >= HTMLMediaElement.HAVE_METADATA;
    if (running && seekable && t >= 0 && t < songEnd()) {
      // The pre-roll's sound runs out on its own at the first note.
      outside = false;
      audio.currentTime = t;
      settle(audio.play());
      return t;
    }
    if (t < closes) return t;
    hold(closes, false);
    return closes;
  };
  const paused = () => (outside ? !running : audio.paused);

  const seek = (to: number) => {
    const t = Math.min(closes, Math.max(opens, to));
    const playing = !paused();
    outside = t < 0 || t >= Math.min(length(), closes);
    if (outside) {
      audio.pause();
      hold(t, playing);
      return;
    }
    quiet();
    audio.currentTime = t;
    if (playing) settle(audio.play());
  };
  const toggle = () => {
    if (!outside) {
      if (audio.paused) settle(audio.play());
      else audio.pause();
      return;
    }
    const t = own();
    // Played again from its last frame, the film starts over.
    hold(!running && t >= closes ? opens : t, !running);
  };
  const onPointer = (event: PointerEvent) => {
    if (event.clientY >= globalThis.innerHeight - SCRUB_REACH) {
      seek(
        opens + (event.clientX / globalThis.innerWidth) * (closes - opens),
      );
      return;
    }
    toggle();
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.code !== 'Space') return;
    event.preventDefault();
    toggle();
  };

  // The span's close is where the picture stops, so what is held there is
  // the picture a moment short of it, the last one played.
  const lastFrame = closes - 1e-3;
  let request = 0;
  const tick = () => {
    const t = now();
    paint(Math.min(t, lastFrame));
    chrome(canvas, ctx, (t - opens) / (closes - opens), paused());
    request = requestAnimationFrame(tick);
  };
  request = requestAnimationFrame(tick);
  canvas.addEventListener('pointerdown', onPointer);
  globalThis.addEventListener('keydown', onKey);
  globalThis.addEventListener('resize', resize);
  return () => {
    cancelAnimationFrame(request);
    audio.pause();
    quiet();
    if (sound) settle(sound.close());
    canvas.removeEventListener('pointerdown', onPointer);
    globalThis.removeEventListener('keydown', onKey);
    globalThis.removeEventListener('resize', resize);
  };
}
