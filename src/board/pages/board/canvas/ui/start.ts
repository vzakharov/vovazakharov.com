/**
 * The board page: an infinite canvas of the items baked into it, overlaid live
 * with the artifact's `db` rows.
 */
// Namespace import: `import { z }` bundles every zod locale (see the item model).
import * as z from 'zod';

import { createLift } from '@/board/shared/lib/lift';
import { itemSchema } from '@/board/entities/item';
import { layOutSheet } from '@/board/features/sheet';

import { type Capabilities, connect } from '../api/runtime.ts';
import { byId, required } from '../lib/dom.ts';
import type { Board } from '../model/board.ts';
import { createStore } from '../model/store.ts';
import { wireControls } from './controls.ts';
import { wireGestures } from './gestures.ts';
import { showStatus } from './status.ts';
import { render } from './view.ts';
import { applyCamera, fit } from './viewport.ts';

/** The address of the page laid out for a PDF, `lib/print-pdf.ts`'s to open. */
const PRINT = '#print';

function boardOnPage(): Board {
  const status = byId('status');
  const baked = z
    .array(itemSchema)
    .parse(JSON.parse(byId('board-data').textContent));
  const stage = byId('stage');
  const board: Board = {
    stage,
    lens: byId('camera'),
    lift: createLift(stage.classList, () => board.camera.zoom),
    world: byId('world'),
    lines: {
      ink: required(document.querySelector<SVGSVGElement>('#lines'), '#lines'),
      hits: required(
        document.querySelector<SVGSVGElement>('#line-hits'),
        '#line-hits',
      ),
    },
    status,
    colors: byId('colors'),
    picker: required(
      document.querySelector<HTMLInputElement>('#image-file'),
      '#image-file',
    ),
    baked,
    camera: { x: 0, y: 0, zoom: 1 },
    selected: undefined,
    picked: new Set(),
    lineTool: false,
    lineFrom: undefined,
    editing: undefined,
    names: {},
    finding: { query: '', match: 0, nextFresh: 0 },
    user: null,
    assets: null,
    store: createStore(
      baked,
      undefined,
      () => {
        render(board);
      },
      (next) => {
        showStatus(status, next);
      },
    ),
  };
  return board;
}

/**
 * Drawn and fitted once every image has settled, a broken one showing as one,
 * and the fonts, whose metrics size the items the lines run between.
 */
async function drawBaked(board: Board): Promise<void> {
  document.body.classList.toggle('snapshot', location.hash === '#snapshot');
  document.body.classList.toggle('printed', location.hash === PRINT);
  render(board);
  fit(board);
  showStatus(board.status, { kind: 'read-only', reason: 'Read-only copy.' });
  await Promise.allSettled([
    ...[...document.images].map(async (img) => img.decode()),
    document.fonts.ready,
  ]);
  render(board);
  fit(board);
}

type Live = Capabilities & {
  /** The viewer's id, when the runtime names one. */
  author: string | null;
  /** Whether the viewer may write, when the runtime says. */
  allowed: boolean | null;
};

/** `undefined` where the page is not on claude.ai, which has nothing to go live with. */
async function live(): Promise<Live | undefined> {
  const capabilities = await connect();
  if (capabilities === undefined) return undefined;
  const { user } = capabilities;
  return {
    ...capabilities,
    author: (await user?.id()) ?? null,
    allowed: (await user?.can('data.write')) ?? null,
  };
}

/** The board taken live: its store overlaid with the db rows, where the viewer may write them. */
function goLive(
  board: Board,
  { db, user, assets, author, allowed }: Live,
): void {
  Object.assign(board, { user, assets });
  document.body.classList.toggle('can-upload', assets !== null);
  board.store = createStore(
    board.baked,
    db !== null && author !== null && allowed !== false
      ? { db, author }
      : undefined,
    () => {
      render(board);
    },
    (next) => {
      showStatus(board.status, next);
    },
  );
  render(board);
}

/**
 * Draws the baked board read-only, then connects to the artifact's runtime and
 * goes live where it may write. A PDF's sheet stays read-only: going live
 * redraws every item, which would undo its layout.
 */
export async function startBoard(): Promise<void> {
  const board = boardOnPage();
  wireGestures(board);
  wireControls(board);
  await drawBaked(board);
  if (location.hash === PRINT) {
    await layOutSheet([board.world, board.lines.ink], (camera) => {
      board.camera = camera;
      applyCamera(board);
    });
    return;
  }
  document.body.dataset['ready'] = 'true';
  const found = await live();
  if (found !== undefined) goLive(board, found);
}
