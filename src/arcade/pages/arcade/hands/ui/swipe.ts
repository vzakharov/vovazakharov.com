/** What a finger or a mouse drawn across the hall does. */
type Swiped = {
  /** Whether it may move anything now. */
  isFree: () => boolean;
  /** It has gone `across` pixels from where it came down. */
  onDrag: (across: number) => void;
  /** It let go, going at `speed` pixels a second across. */
  onLetGo: (speed: number) => void;
  /** It came down and went up on the spot, `x` pixels from the middle of the hall. */
  onTap: (x: number, target: Element) => void;
};

/** Pixels a tap may wander. */
const SPOT = 8;

/** Milliseconds a finger that stopped takes to be going nowhere. */
const STOPPED = 90;

/** Hears swipes and taps anywhere in `hall` but on what has presses of its own. */
export function swipesOn(
  hall: HTMLElement,
  { isFree, onDrag, onLetGo, onTap }: Swiped,
  signal: AbortSignal,
): void {
  type Drag = { id: number; from: number; at: number; when: number };
  let drag: Drag | null = null;
  let [speed, isMoved] = [0, false];

  hall.addEventListener(
    'pointerdown',
    (event) => {
      const { target, pointerId: id, clientX, timeStamp } = event;
      const isOwn =
        target instanceof Element &&
        target.closest('button, input, textarea, a, [data-hold], [data-own]');
      if (isOwn !== null || !isFree() || drag !== null) return;
      drag = { id, from: clientX, at: clientX, when: timeStamp };
      [speed, isMoved] = [0, false];
    },
    { signal },
  );
  hall.addEventListener(
    'pointermove',
    ({ pointerId, clientX, timeStamp }) => {
      if (drag?.id !== pointerId) return;
      const across = clientX - drag.from;
      if (!isMoved && Math.abs(across) < SPOT) return;
      if (!isMoved) hall.setPointerCapture(pointerId);
      isMoved = true;
      const seconds = Math.max(1, timeStamp - drag.when) / 1000;
      speed = speed * 0.4 + ((clientX - drag.at) / seconds) * 0.6;
      drag = { ...drag, at: clientX, when: timeStamp };
      onDrag(across);
    },
    { signal },
  );
  /** Whether it stayed on the spot. */
  const end = ({ pointerId, timeStamp }: PointerEvent): boolean => {
    if (drag?.id !== pointerId) return false;
    const { when } = drag;
    drag = null;
    if (isMoved) onLetGo(timeStamp - when > STOPPED ? 0 : speed);
    return !isMoved;
  };
  hall.addEventListener(
    'pointerup',
    (event) => {
      const { clientX, target } = event;
      if (end(event) && target instanceof Element) {
        onTap(clientX - hall.clientWidth / 2, target);
      }
    },
    { signal },
  );
  hall.addEventListener(
    'pointercancel',
    (event) => {
      end(event);
    },
    { signal },
  );
}
