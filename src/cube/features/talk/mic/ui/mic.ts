import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose } from '@/kernel/shared/typings';

import type { Talking } from '@/cube/shared/backend-protocol';
import { workerFailure } from '@/cube/shared/web-worker';

import type { Dictated } from '../../scribe';
import { tap } from './tap';

/**
 * Why nothing is said though the key is down: the browser was not let open the
 * microphone, there is none that works, or the key was let go before it opened,
 * as happens when the browser's question takes the focus off the page.
 */
type MicTrouble = 'refused' | 'missing' | 'early';

type Hears = {
  /** Hears what is said as it is written, a hush last. */
  onSaid: (said: Talking) => void;
  /** Hears whether the microphone is open, and what is said is heard, as that changes. */
  onOpen: (isOpen: boolean) => void;
  onTrouble: (trouble: MicTrouble) => void;
};

/** The player's microphone, shut until the key is held. */
export type Mic = CanDispose & {
  /** The key is down. */
  hold: () => void;
  /** It is let go: the microphone is shut there and then. */
  letUp: () => void;
};

const troubleOf = (error: unknown): MicTrouble =>
  error instanceof DOMException && error.name === 'NotAllowedError'
    ? 'refused'
    : 'missing';

/** The player's microphone, its writer getting ready from now on. */
export function openMic({ onSaid, onOpen, onTrouble }: Hears): Mic {
  let shut: (() => void) | null = null;
  /** The hold under way, each an object of its own. */
  let held: object | null = null;

  /** Null once it has failed, until the next hold. */
  let writer: Worker | null = null;
  /** Ends what the page hears of a writer: one ended while its scripts load says that they failed. */
  const ending = new AbortController();
  const untilEnded = pick(ending, 'signal');

  const begun = (): Worker => {
    const started = new Worker(new URL('mic-worker.ts', import.meta.url), {
      type: 'module',
    });
    started.addEventListener(
      'message',
      ({ data }: MessageEvent<Talking>) => {
        onSaid(data);
      },
      untilEnded,
    );
    started.addEventListener(
      'error',
      (event) => {
        reportError(new Error(`mic: ${workerFailure(event)}`));
        letGo();
        started.terminate();
        writer = null;
        onTrouble('missing');
      },
      untilEnded,
    );
    return started;
  };

  writer = begun();

  const dictate = (dictated: Dictated, transfer: Transferable[] = []): void => {
    writer?.postMessage(dictated, transfer);
  };

  const mic = tap({
    onSound: (samples) => {
      if (shut !== null) {
        dictate({ part: 'sound', samples }, [samples.buffer]);
      }
    },
    onLost: () => {
      letGo();
      onTrouble('missing');
    },
  });

  function letGo(): void {
    held = null;
    if (shut === null) return;
    shut();
    shut = null;
    dictate({ part: 'end' });
    onOpen(false);
  }

  const open = async (hold: object): Promise<void> => {
    const opened = await mic.open();
    if (held !== hold) {
      opened.shut();
      // Held again since, the later hold has the say.
      if (held === null) onTrouble('early');
      return;
    }
    ({ shut } = opened);
    dictate({ part: 'begin', ...pick(opened, 'sampleRate') });
    onOpen(true);
  };

  return {
    hold: () => {
      if (held !== null) return;
      const hold = {};
      held = hold;
      writer ??= begun();
      open(hold).catch((error: unknown) => {
        if (held === hold) held = null;
        onTrouble(troubleOf(error));
      });
    },
    letUp: letGo,
    dispose: () => {
      letGo();
      mic.dispose();
      ending.abort();
      writer?.terminate();
    },
  };
}
