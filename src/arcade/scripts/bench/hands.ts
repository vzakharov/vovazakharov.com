import { PAD } from '@/arcade/entities/game';

const KEYS: Readonly<Record<string, number>> = {
  ArrowLeft: PAD.left,
  KeyA: PAD.left,
  ArrowRight: PAD.right,
  KeyD: PAD.right,
  ArrowUp: PAD.up,
  KeyW: PAD.up,
  ArrowDown: PAD.down,
  KeyS: PAD.down,
  Space: PAD.button,
  Enter: PAD.button,
  KeyX: PAD.button,
  KeyZ: PAD.button,
};

/** How far from its middle, as a share of its size, the stick has to be pushed. */
const SLACK = 0.14;

/** The bits of a stick pushed `x` across and `y` down, eight ways and still. */
function pushed(x: number, y: number): number {
  if (Math.hypot(x, y) < SLACK) return 0;
  const isAcross = Math.abs(x) > Math.abs(y) * 0.42;
  const isDown = Math.abs(y) > Math.abs(x) * 0.42;
  return (
    (isAcross ? (x < 0 ? PAD.left : PAD.right) : 0) |
    (isDown ? (y < 0 ? PAD.up : PAD.down) : 0)
  );
}

/** Whether somebody is typing, and the keys are theirs. */
const isTyping = (): boolean =>
  document.activeElement instanceof HTMLTextAreaElement ||
  document.activeElement instanceof HTMLInputElement;

/** The keys, and the stick and the button on the panel; answers what is held now. */
export function handsOn(stick: HTMLElement, button: HTMLElement): () => number {
  const keys = new Map<string, number>();
  let [pushedTo, isPressed] = [0, false];
  globalThis.addEventListener('keydown', (event) => {
    const bit = KEYS[event.code];
    const isShortcut = event.ctrlKey || event.metaKey || event.altKey;
    if (bit === undefined || isTyping() || isShortcut) return;
    // A button in the page that has the focus is pressed by Space and Enter itself.
    if (
      bit === PAD.button &&
      document.activeElement instanceof HTMLButtonElement
    ) {
      document.activeElement.blur();
    }
    event.preventDefault();
    keys.set(event.code, bit);
  });
  globalThis.addEventListener('keyup', ({ code }) => {
    keys.delete(code);
  });
  globalThis.addEventListener('blur', () => {
    keys.clear();
  });
  const lean = (event: PointerEvent): void => {
    const { left, top, width, height } = stick.getBoundingClientRect();
    pushedTo = pushed(
      (event.clientX - left) / width - 0.5,
      (event.clientY - top) / height - 0.5,
    );
  };
  stick.addEventListener('pointerdown', (event) => {
    stick.setPointerCapture(event.pointerId);
    lean(event);
  });
  stick.addEventListener('pointermove', (event) => {
    if (stick.hasPointerCapture(event.pointerId)) lean(event);
  });
  for (const ending of ['pointerup', 'pointercancel'] as const) {
    stick.addEventListener(ending, () => {
      pushedTo = 0;
    });
    button.addEventListener(ending, () => {
      isPressed = false;
    });
  }
  button.addEventListener('pointerdown', (event) => {
    button.setPointerCapture(event.pointerId);
    isPressed = true;
  });
  return () => {
    let held = pushedTo | (isPressed ? PAD.button : 0);
    for (const bit of keys.values()) held |= bit;
    return held;
  };
}
