import type { CanDispose } from '@/kernel/shared/typings';

import {
  type Drawing,
  type Inked,
  JOTTED_ON,
  type Stroke,
} from '@/cube/shared/backend-protocol';

import { drawInk, drawPart, LOOKS_AHEAD } from '../lib/ink';
import {
  added,
  isOnSheet,
  leaving,
  lifted,
  moved,
  type Pass,
  roomLeft,
  type Spot,
  touched,
} from '../lib/pen';
import { drawSheet } from '../lib/sheet-paper';
import { fitCanvas } from './fit-canvas';

/** A touch wider than this many CSS pixels is a palm. */
const PALM_WIDE = 80;

/** Two fingers landing within this many milliseconds of each other are not drawing. */
const PINCH_MS = 150;

/** The sheet's two canvases, one over the other. */
type Layers = {
  /** The paper, and the ink that stays as it is. */
  dry: HTMLCanvasElement;
  /** The end of the stroke being drawn, still to change; the pointer lands on it. */
  wet: HTMLCanvasElement;
};

/** The pointer that is drawing, as it landed, with the pen in it, and what it has drawn since. */
type Hand = Pick<PointerEvent, 'pointerId' | 'pointerType' | 'timeStamp'> & {
  pen: Inked;
  last: Spot;
  /** The stroke it is drawing; null while it is past the sheet's edge. */
  pass: Pass | null;
  /** The point of `pass` the dry canvas has it inked to. */
  inkedTo: number;
};

export type Jotting = CanDispose & {
  /** Has `drawing` on the sheet, under whatever stroke is being drawn. */
  show: (drawing: Drawing) => void;
  /** Takes `pen` to draw with from the next stroke on; null draws nothing. */
  take: (pen: Inked | null) => void;
};

function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('No 2D canvas to draw a sheet on');
  return context;
}

const lastPoint = ({ points }: Stroke): number => points.length / 2 - 1;

/** Inks `stroke` from its point `from` on. */
function inkFrom(
  context: CanvasRenderingContext2D,
  stroke: Stroke,
  from: number,
  to = lastPoint(stroke),
): void {
  drawPart(context, stroke, { from, to }, context.canvas);
}

/** A long press on the sheet is a slow dot, and asks for no menu. */
const onMenu = (event: Event): void => {
  event.preventDefault();
};

const isSame = (a: Drawing, b: Drawing): boolean =>
  a.length === b.length && a.every((stroke, i) => stroke === b[i]);

/**
 * A pen over `sheet`, none until one is taken: what a mouse, a finger or a stylus draws is on the
 * canvases at once, and as the pen lifts `onDrawn` hears what is on the
 * sheet. A second finger draws nothing, nor does a palm, nor any touch once a
 * stylus has drawn.
 */
export function openJotting(
  layers: Layers,
  sheet: string,
  onDrawn: (drawing: Drawing) => void,
): Jotting {
  const { dry, wet } = layers;
  const [paper, over] = [contextOf(dry), contextOf(wet)];
  let onSheet: Drawing = [];
  let taken: Inked | null = null;
  let hand: Hand | null = null;
  let hasStylus = false;

  /** Inks the stroke being drawn: what has settled of it for good, the rest for now. */
  const ink = (): void => {
    over.clearRect(0, 0, wet.width, wet.height);
    const pass = hand?.pass ?? null;
    if (hand === null || pass === null) return;
    const settled = lastPoint(pass) - LOOKS_AHEAD;
    if (settled > hand.inkedTo) {
      inkFrom(paper, pass, hand.inkedTo, settled);
      hand.inkedTo = settled;
    }
    inkFrom(over, lifted(pass), hand.inkedTo);
  };

  const redraw = (): void => {
    fitCanvas(dry);
    fitCanvas(wet);
    drawSheet(paper, dry, sheet);
    drawInk(paper, onSheet, dry);
    if (hand !== null) hand.inkedTo = 0;
    ink();
  };

  const lift = (drawing: Hand): void => {
    if (drawing.pass === null) return;
    onSheet = added(onSheet, lifted(drawing.pass));
    // As much of the stroke as there was room for.
    const stroke = onSheet.at(-1);
    if (stroke !== undefined) inkFrom(paper, stroke, drawing.inkedTo);
    drawing.pass = null;
    drawing.inkedTo = 0;
    onDrawn(onSheet);
  };

  /** Takes the stroke being drawn back off the sheet, and draws no more of it. */
  const drop = (): void => {
    hand = null;
    redraw();
  };

  const spotOf = ({ clientX, clientY, timeStamp }: PointerEvent): Spot => {
    const { left, top, width, height } = wet.getBoundingClientRect();
    return {
      x: ((clientX - left) / width) * JOTTED_ON.wide,
      y: ((clientY - top) / height) * JOTTED_ON.tall,
      timeStamp,
    };
  };

  /** Moves the pen on to `spot`; past the sheet's edge it draws nothing. */
  const go = (drawing: Hand, spot: Spot): void => {
    const { pen, last, pass } = drawing;
    drawing.last = spot;
    if (isOnSheet(spot)) {
      const next = moved(pass ?? touched(pen, leaving(spot, last)), spot);
      drawing.pass = next;
      if (next.points.length / 2 >= roomLeft(onSheet)) lift(drawing);
    } else if (pass !== null) {
      drawing.pass = moved(pass, leaving(last, spot));
      lift(drawing);
    }
  };

  const onDown = (event: PointerEvent): void => {
    const { pointerId, pointerType, timeStamp, button, width, height } = event;
    if (button !== 0) return;
    if (pointerType === 'touch') {
      if (hasStylus || Math.max(width, height) > PALM_WIDE) return;
      if (hand !== null && timeStamp - hand.timeStamp < PINCH_MS) {
        drop();
        return;
      }
    } else if (pointerType === 'pen') {
      hasStylus = true;
      if (hand?.pointerType === 'touch') drop();
    }
    if (hand !== null || taken === null) return;
    const [pen, last] = [taken, spotOf(event)];
    const pass = roomLeft(onSheet) === 0 ? null : touched(pen, last);
    hand = { pointerId, pointerType, timeStamp, pen, last, pass, inkedTo: 0 };
    wet.setPointerCapture(pointerId);
    ink();
  };

  const onMove = (event: PointerEvent): void => {
    if (hand?.pointerId !== event.pointerId) return;
    // Every place it has been since the last frame, where the browser says.
    const all = event.getCoalescedEvents();
    for (const each of all.length === 0 ? [event] : all) {
      if (roomLeft(onSheet) > 0) go(hand, spotOf(each));
    }
    ink();
  };

  const onUp = (event: PointerEvent): void => {
    if (hand?.pointerId !== event.pointerId) return;
    lift(hand);
    hand = null;
    ink();
  };

  /** The browser took the pointer: for a palm, or a gesture of its own. */
  const onCancel = ({ pointerId }: PointerEvent): void => {
    if (hand?.pointerId === pointerId) drop();
  };

  wet.addEventListener('pointerdown', onDown);
  wet.addEventListener('pointermove', onMove);
  wet.addEventListener('pointerup', onUp);
  wet.addEventListener('pointercancel', onCancel);
  wet.addEventListener('contextmenu', onMenu);
  const resized = new ResizeObserver(redraw);
  resized.observe(wet);

  return {
    show: (drawing) => {
      if (isSame(drawing, onSheet)) return;
      onSheet = drawing;
      redraw();
    },
    take: (pen) => {
      taken = pen;
    },
    dispose: () => {
      resized.disconnect();
      wet.removeEventListener('pointerdown', onDown);
      wet.removeEventListener('pointermove', onMove);
      wet.removeEventListener('pointerup', onUp);
      wet.removeEventListener('pointercancel', onCancel);
      wet.removeEventListener('contextmenu', onMenu);
    },
  };
}
