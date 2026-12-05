/**
 * Pointer gestures on the stage: pan by dragging the background or scrolling,
 * zoom with ctrl or a pinch, drag an item to move it or its corner to resize
 * it, double-click to add a sticky or edit a text. A zone moves with what lies
 * inside it, alone with alt held. A press on a link in an item's text is the
 * link's alone.
 */
import { pick } from '@/kernel/shared/lib/collections';
import type { WithId } from '@/kernel/shared/typings';

import type { Centred, Distant, Point, Zoomed } from '@/scene/shared/lib/plane';

import type { Item } from '@/board/entities/item';

import { toWorld, zoomAt } from '../../camera/index.ts';
import { itemIdAt, membersOf, onLink } from '../lib/dom.ts';
import type { Board, WithCamera } from '../model/board.ts';
import { addSticky, pickLineEnd, startEditing } from './actions.ts';
import { find, nodeOf, placed, rectOf, select } from './view.ts';
import { applyCamera, screenPoint } from './viewport.ts';

/**
 * A drag holds ids and numbers, never nodes: a snapshot arriving mid-drag
 * re-renders the world, and a detached node reads its offsets as 0, so the
 * drop is computed from where the drag began plus how far it went.
 */
type Drag =
  | { kind: 'pan'; start: Point; camera: Zoomed }
  | {
      kind: 'move';
      id: string;
      start: Point;
      origin: Point;
      /** How far the item has gone, in world units. */
      offset: Point;
      moved: boolean;
      /** What a zone's move carries along; empty for any other item, or with alt held. */
      carried: Carried[];
    }
  | {
      kind: 'resize';
      id: string;
      start: Point;
      w: number;
      h: number;
      /** The size the drag has reached. */
      size: { w: number; h: number };
      zone: boolean;
    };

/** A carried item, and where it stood when the drag began. */
type Carried = WithId & { grabbedAt: Point };

const placeNode = (board: Board, id: string, at: Point): void => {
  const node = nodeOf(board, id);
  if (node === null) return;
  node.style.left = `${at.x}px`;
  node.style.top = `${at.y}px`;
};

const shifted = (at: Point, by: Point): Point => ({
  x: Math.round(at.x + by.x),
  y: Math.round(at.y + by.y),
});

type Pinch = Distant & WithCamera & Centred;

const distance = (a: Point, b: Point): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

function dragged(board: Board, drag: Drag, point: Point): void {
  const dx = point.x - drag.start.x;
  const dy = point.y - drag.start.y;
  const { zoom } = board.camera;
  if (drag.kind === 'pan') {
    board.camera = {
      ...drag.camera,
      x: drag.camera.x + dx,
      y: drag.camera.y + dy,
    };
    applyCamera(board, true);
  } else if (drag.kind === 'move') {
    if (Math.hypot(dx, dy) > 3) drag.moved = true;
    drag.offset = { x: dx / zoom, y: dy / zoom };
    placeNode(board, drag.id, shifted(drag.origin, drag.offset));
    for (const { id, grabbedAt } of drag.carried)
      placeNode(board, id, shifted(grabbedAt, drag.offset));
  } else {
    drag.size = {
      w: Math.round(Math.max(80, drag.w + dx / zoom)),
      h: Math.round(Math.max(80, drag.h + dy / zoom)),
    };
    const node = nodeOf(board, drag.id);
    if (node === null) return;
    node.style.width = `${drag.size.w}px`;
    if (drag.zone) node.style.height = `${drag.size.h}px`;
  }
}

/** What a zone holds, as it is drawn now; nothing for any other item. */
function carriedBy(board: Board, item: Item): Carried[] {
  if (item.kind !== 'zone') return [];
  const zone = rectOf(board, item.id);
  if (zone === undefined) return [];
  const rects = placed(board).flatMap(({ id }) => {
    const rect = rectOf(board, id);
    return rect === undefined ? [] : [{ id, rect }];
  });
  return membersOf({ ...pick(item, 'id'), rect: zone }, rects).flatMap((id) => {
    const member = find(board, id);
    return member === undefined || member.kind === 'line'
      ? []
      : [{ id, grabbedAt: pick(member, 'x', 'y') }];
  });
}

/** The item a finished move or resize leaves, written back. */
function dropped(board: Board, drag: Drag): void {
  if (drag.kind === 'pan') return;
  const item = find(board, drag.id);
  if (item === undefined || item.kind === 'line') return;
  if (drag.kind === 'move') {
    if (!drag.moved) return;
    const writes = drag.carried.flatMap(({ id, grabbedAt }) => {
      const member = find(board, id);
      return member === undefined || member.kind === 'line'
        ? []
        : [{ ...member, ...shifted(grabbedAt, drag.offset) }];
    });
    for (const written of [
      { ...item, ...shifted(drag.origin, drag.offset) },
      ...writes,
    ])
      board.store.write?.(written);
    return;
  }
  board.store.write?.(
    item.kind === 'zone'
      ? { ...item, ...drag.size }
      : { ...item, ...pick(drag.size, 'w') },
  );
}

export function wireGestures(board: Board): void {
  let drag: Drag | undefined;
  const pointers = new Map<number, Point>();
  let pinch: Pinch | undefined;

  function startPinch(): void {
    const [a, b] = [...pointers.values()];
    if (a === undefined || b === undefined) return;
    pinch = {
      distance: distance(a, b),
      ...pick(board, 'camera'),
      centre: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
    drag = undefined;
  }

  function startItemDrag(event: PointerEvent, id: string, point: Point): void {
    select(board, id);
    const item = find(board, id);
    const node = nodeOf(board, id);
    if (
      board.store.write === undefined ||
      item === undefined ||
      item.kind === 'line' ||
      node === null
    )
      return;
    board.stage.setPointerCapture(event.pointerId);
    drag =
      event.target instanceof Element &&
      event.target.classList.contains('resize')
        ? {
            kind: 'resize',
            id,
            start: point,
            w: node.offsetWidth,
            h: node.offsetHeight,
            size: { w: node.offsetWidth, h: node.offsetHeight },
            zone: item.kind === 'zone',
          }
        : {
            kind: 'move',
            id,
            start: point,
            origin: pick(item, 'x', 'y'),
            offset: { x: 0, y: 0 },
            moved: false,
            carried: event.altKey ? [] : carriedBy(board, item),
          };
  }

  board.stage.addEventListener('pointerdown', (event) => {
    if (
      (event.target instanceof Node &&
        board.editing?.contains(event.target) === true) ||
      onLink(event.target)
    )
      return;
    const point = screenPoint(board, event);
    pointers.set(event.pointerId, point);
    if (pointers.size === 2) {
      startPinch();
      return;
    }
    const id = itemIdAt(event.target);
    if (id !== undefined && board.lineTool) pickLineEnd(board, id);
    else if (id === undefined) {
      if (board.selected !== undefined) select(board, undefined);
      board.stage.setPointerCapture(event.pointerId);
      drag = { kind: 'pan', start: point, ...pick(board, 'camera') };
    } else startItemDrag(event, id, point);
  });

  board.stage.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    const point = screenPoint(board, event);
    pointers.set(event.pointerId, point);
    const [a, b] = [...pointers.values()];
    if (pinch !== undefined && a !== undefined && b !== undefined) {
      board.camera = zoomAt(
        pinch.camera,
        pinch.centre,
        distance(a, b) / pinch.distance,
      );
      applyCamera(board);
      return;
    }
    if (drag !== undefined) dragged(board, drag, point);
  });

  function endPointer(event: PointerEvent): void {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinch = undefined;
    const ended = drag;
    drag = undefined;
    if (ended !== undefined) dropped(board, ended);
  }
  board.stage.addEventListener('pointerup', endPointer);
  board.stage.addEventListener('pointercancel', endPointer);

  board.stage.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const { camera } = board;
      board.camera = event.ctrlKey
        ? zoomAt(
            camera,
            screenPoint(board, event),
            Math.exp(-event.deltaY / 200),
          )
        : { ...camera, x: camera.x - event.deltaX, y: camera.y - event.deltaY };
      applyCamera(board, !event.ctrlKey);
    },
    { passive: false },
  );

  board.stage.addEventListener('dblclick', (event) => {
    if (board.store.write === undefined || onLink(event.target)) return;
    const id = itemIdAt(event.target);
    if (id === undefined)
      addSticky(board, toWorld(board.camera, screenPoint(board, event)));
    else startEditing(board, id);
  });
}
