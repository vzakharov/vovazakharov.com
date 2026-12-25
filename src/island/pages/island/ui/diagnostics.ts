import { frameRateText, paceFields } from '../lib/pace';
import { formatPlace } from '../lib/place-hash';
import { shareLink, whereFields } from '../lib/where-line';
import type { IslandScene } from './island-scene-api';
import { measure, MEASURE_QUERY } from './measure';
import { shareInForce } from './real/clouds/clouds-share';
import { treesShown } from './real/trees/trees-shown';

/** Toggles the diagnostics panel, by `KeyboardEvent.code`: `I`, for info, on every layout. */
export const DIAGNOSTICS_KEY = 'KeyI';

/** Toggles just the frame rate in the corner. */
export const FRAME_RATE_KEY = 'KeyF';

/** How often the visible readings refresh, ms. */
const REFRESH_MS = 250;

/** How a copy to the clipboard went: the text, and the error the clipboard gave if it refused. */
export type Copied =
  | { readonly text: string; readonly ok: true }
  | { readonly text: string; readonly ok: false; readonly error: Error };

/** Where the measurement stands: on a reading, done with its table, or failed. */
type Measured =
  | { readonly step: string }
  | { readonly table: string }
  | { readonly error: Error };

/** What the open panel shows, and what its buttons do. */
export type Panel = {
  readonly rows: readonly string[];
  /**
   * Writes the view's share link into the address bar, without a history
   * entry or a `hashchange`, and onto the clipboard; resolves with how the
   * copy went, never rejecting.
   */
  readonly copyLink: () => Promise<Copied>;
  /** The measurement this page ran or is running; none before the first. */
  readonly measured: Measured | null;
  /** Starts a measurement, unless one is running. */
  readonly measure: () => void;
  /** Puts `table` on the clipboard, resolving as `copyLink` does. */
  readonly copyTable: (table: string) => Promise<Copied>;
};

/**
 * Lets the player open a panel over the view of what reproduces it, the
 * eye's height over the sea, its speed and the frame time, with a button
 * copying the view's share link and one measuring what each look and each of
 * `?without=`'s costs takes: `I` toggles it, and `?measure` opens it and
 * starts a measurement once the scene is up. `F` toggles the frame rate
 * independently. Both readings share a timer that stops when both are hidden.
 */
export function installDiagnostics(
  scene: IslandScene,
  host: HTMLElement,
  onPanel: (panel: Panel | null) => void,
  onRate: (rate: string | null) => void,
): () => void {
  const view = host.ownerDocument.defaultView ?? globalThis;
  let refresh: ReturnType<typeof setInterval> | undefined;
  let measured: Measured | null = null;
  /** Whether `?measure` asked for a measurement no frame has started yet. */
  let measureOnLoad = new URLSearchParams(view.location.search).has(
    MEASURE_QUERY,
  );
  let panelOpen = measureOnLoad;
  let rateOpen = false;

  const toClipboard = async (text: string): Promise<Copied> => {
    try {
      await view.navigator.clipboard.writeText(text);
      return { text, ok: true };
    } catch (error) {
      // A page with no clipboard (no secure context) fails here too, as a TypeError.
      const cause = error instanceof Error ? error : new Error(String(error));
      return { text, ok: false, error: cause };
    }
  };

  const copyLink = async (): Promise<Copied> => {
    const where = scene.where();
    view.history.replaceState(view.history.state, '', formatPlace(where.place));
    return toClipboard(shareLink(where.page, where.place));
  };

  const heading = () => {
    const { width = 0, height = 0 } = host.querySelector('canvas') ?? {};
    return [
      ...whereFields(scene.where()),
      `backend ${scene.backend()}, canvas ${String(width)}×${String(height)} device px`,
    ];
  };

  const show = () => {
    const pace = scene.pace();
    if (pace === undefined) return;
    if (rateOpen) onRate(frameRateText(pace.frameMs));
    if (!panelOpen) return;
    if (measureOnLoad) {
      measureOnLoad = false;
      start();
    }
    const share = shareInForce(view);
    onPanel({
      rows: [
        ...whereFields(scene.where()),
        ...paceFields(pace),
        share === null
          ? 'clouds share none (not marched)'
          : `clouds share ${String(share)}`,
        `trees ${treesShown(view.location.search)}`,
      ],
      copyLink,
      measured,
      measure: start,
      copyTable: toClipboard,
    });
  };

  function start(): void {
    if (measured !== null && 'step' in measured) return;
    const tell = (next: Measured) => {
      measured = next;
      if (panelOpen) show();
    };
    tell({ step: '' });
    measure(scene, view, heading, (step) => {
      tell({ step });
    }).then(
      (table) => {
        tell({ table });
      },
      (error: unknown) => {
        tell({
          error: error instanceof Error ? error : new Error(String(error)),
        });
      },
    );
  }

  const update = () => {
    if (panelOpen || rateOpen) {
      show();
      refresh ??= setInterval(show, REFRESH_MS);
    } else {
      clearInterval(refresh);
      refresh = undefined;
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (event.code === DIAGNOSTICS_KEY) {
      panelOpen = !panelOpen;
      if (!panelOpen) onPanel(null);
    } else if (event.code === FRAME_RATE_KEY) {
      rateOpen = !rateOpen;
      if (!rateOpen) onRate(null);
    } else return;
    event.preventDefault();
    update();
  };

  const bound = new AbortController();
  const { signal } = bound;
  view.addEventListener('keydown', onKeyDown, { signal });
  // The panel opens at once; `show` starts the measurement at the first drawn frame.
  if (measureOnLoad) update();
  return () => {
    bound.abort();
    panelOpen = false;
    clearInterval(refresh);
  };
}
