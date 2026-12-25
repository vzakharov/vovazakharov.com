import { asError } from '@/kernel/shared/lib/error-class';
import type { CanDispose } from '@/kernel/shared/typings';

import { keeping } from '@/cube/shared/keeping';

import type { Input, Said } from '../../body';
import { pressedShift, WALKING } from '../model/pace';
import { bindTouch } from './touch';

/** Radians of look per pixel of mouse travel. */
const LOOK_PER_PIXEL = 0.0025;

type Axis = 'walk' | 'strafe' | 'turnKeys' | 'tiltKeys';

/** Keys by physical position (`KeyboardEvent.code`), so any layout walks. */
const AXES = {
  KeyW: { axis: 'walk', sign: 1 },
  KeyS: { axis: 'walk', sign: -1 },
  KeyD: { axis: 'strafe', sign: 1 },
  KeyA: { axis: 'strafe', sign: -1 },
  ArrowRight: { axis: 'turnKeys', sign: 1 },
  ArrowLeft: { axis: 'turnKeys', sign: -1 },
  ArrowUp: { axis: 'tiltKeys', sign: 1 },
  ArrowDown: { axis: 'tiltKeys', sign: -1 },
} as const satisfies Record<string, { axis: Axis; sign: 1 | -1 }>;

type Code = keyof typeof AXES;

const isCode = (code: string): code is Code => Object.hasOwn(AXES, code);

/** What a key or a button on screen sets off by one press. */
export type Press = 'use' | 'fire' | 'view';

/**
 * The keys pressed once for one thing, by position as the axes are: what is in
 * reach used, what is in the hands fired, or looked at.
 */
const PRESSES = {
  KeyE: 'use',
  Space: 'fire',
  KeyV: 'view',
} as const satisfies Record<string, Press>;

/**
 * The keys that answer a question, by the letter the question names: the
 * letter a key types where the layout types Latin ones, its position where
 * it does not.
 */
const ANSWERS = { y: 'yes', n: 'no' } as const;
const ANSWER_CODES = { KeyY: 'yes', KeyN: 'no' } as const;

const isIn = <T extends object>(
  table: T,
  key: string,
): key is string & keyof T => Object.hasOwn(table, key);

/** What pressing the key typing `key` at position `code` answers, if anything. */
export function answerOf(key: string, code: string): Input['answer'] {
  const letter = key.toLowerCase();
  if (/^[a-z]$/u.test(letter))
    return isIn(ANSWERS, letter) ? ANSWERS[letter] : null;
  return isIn(ANSWER_CODES, code) ? ANSWER_CODES[code] : null;
}

/**
 * The word that, typed with a floor's two digits after it, takes the body to
 * that floor: its keys by position, as the axes are, so it is typed where a
 * QWERTY has `goto05`.
 */
const GO_TO =
  /^KeyG KeyO KeyT KeyO (?:Digit|Numpad)(\d) (?:Digit|Numpad)(\d)$/u;
const GO_TO_KEYS = 6;
/** That word as it stands before either digit. */
const GOING = /KeyG KeyO KeyT KeyO(?: (?:Digit|Numpad)\d)?$/u;

/** The keys that take the matchboxes out, by position. */
const SLOT = /^(?:Digit|Numpad)([1-9])$/u;

/** Which matchbox the key of `code` takes out, from 1; null for none, and for a digit of the cheat being `typed`. */
export function slotOf(code: string, typed: readonly string[]): number | null {
  const asked = SLOT.exec(code);
  return asked === null || GOING.test(typed.join(' '))
    ? null
    : Number(asked[1]);
}

/** The keys that, held, give the body the pace it does not stand at. */
const SHIFTS = new Set(['ShiftLeft', 'ShiftRight']);

/** Whether keys typed at `target` are text, not a move. */
const isTextField = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLInputElement &&
      !['button', 'checkbox', 'radio', 'range', 'reset', 'submit'].includes(
        target.type,
      )));

/** What a button on screen presses in place of a key. */
export type Pressing = {
  /** Does what the key of `what` does. */
  press: (what: Press) => void;
};

export type InputBinding = CanDispose &
  Pressing & {
    /** This frame's input; the look deltas accumulated since the last read. */
    read: () => Input;
    /**
     * Whether a Shift key has been pressed since the binding began, or on an
     * earlier visit that left its pace stored.
     */
    shifted: () => boolean;
    /** Says `said` to the question, as its key would: for a button on screen. */
    say: (said: Said) => void;
  };

/**
 * Keyboard, pointer-lock mouse and fingers bound to `target`. Keys move
 * whenever the page has focus, except while typing into a text field; a click
 * on `target` takes the pointer lock, and only while it is held does the mouse
 * look. A refused lock goes to `onError`; a tap asks for none, since a phone
 * has none to give, and the fingers walk and look as `bindTouch` reads them.
 * The body walks at first; Shift held gives it the other pace, and a double
 * press of Shift makes that pace the one it stands at, kept for the player's
 * next visit. These presses are the walk's alone, Space scrolling nothing and
 * pressing no button that has the focus, unless something `isHeld` before the
 * walk: a dialog that stops it, whose keys they then are. The map, seen whole,
 * stops nothing, so doors open and matches are lit under it.
 */
export function bindInput(
  target: HTMLElement,
  onError: (error: Error) => void,
  isHeld: () => boolean,
): InputBinding {
  const held = new Set<Code>();
  const shifts = new Set<string>();
  let pace = WALKING;
  let shifted = false;
  /** Takes up the pace this player last stood at; one who never set it walks. */
  const recall = (): void => {
    const runsUnheld = keeping.isOn('run');
    pace = runsUnheld === null ? WALKING : { ...WALKING, runsUnheld };
    shifted ||= runsUnheld !== null;
  };
  recall();
  const stopRecalling = keeping.subscribe((event) => {
    if (event !== 'wrote') recall();
  });
  let turn = 0;
  let tilt = 0;
  const presses = new Set<Press>();
  let answer: Input['answer'] = null;
  let slot: number | null = null;
  let goTo: number | null = null;
  let typed: string[] = [];
  const locked = () => document.pointerLockElement === target;
  const touch = bindTouch(target);

  // Older engines return nothing rather than a promise, hence the `resolve`.
  const onClick = () => {
    if (!locked() && !touch.touching()) {
      Promise.resolve(target.requestPointerLock()).catch((error: unknown) => {
        onError(asError(error));
      });
    }
  };
  const onMove = (event: MouseEvent) => {
    if (!locked()) return;
    turn += event.movementX * LOOK_PER_PIXEL;
    tilt -= event.movementY * LOOK_PER_PIXEL;
  };
  const onKey = (event: KeyboardEvent) => {
    const {
      code,
      key,
      type,
      ctrlKey,
      metaKey,
      repeat,
      target: on,
      timeStamp,
    } = event;
    const notAMove = isTextField(on) || ctrlKey || metaKey;
    if (type === 'keydown' && !repeat && !notAMove) {
      slot = slotOf(code, typed) ?? slot;
      typed = [...typed, code].slice(-GO_TO_KEYS);
      const floor = GO_TO.exec(typed.join(' '));
      if (floor !== null) {
        goTo = Number(`${floor[1] ?? ''}${floor[2] ?? ''}`);
        typed = [];
      }
    }
    if (type === 'keydown' && !repeat && !notAMove) {
      answer = answerOf(key, code) ?? answer;
    }
    if (isIn(PRESSES, code)) {
      if (notAMove || isHeld()) return;
      // A held Space scrolls at each repeat, and presses a button once let go.
      event.preventDefault();
      if (type === 'keydown' && !repeat) presses.add(PRESSES[code]);
      return;
    }
    if (SHIFTS.has(code)) {
      if (type === 'keyup') shifts.delete(code);
      else shifts.add(code);
      if (type === 'keydown' && !repeat && !notAMove) {
        const next = pressedShift(pace, timeStamp / 1000);
        if (next.runsUnheld !== pace.runsUnheld) {
          keeping.set('run', next.runsUnheld);
        }
        pace = next;
        shifted = true;
      }
      return;
    }
    if (!isCode(code)) return;
    if (type === 'keyup') {
      held.delete(code);
      return;
    }
    if (notAMove) return;
    event.preventDefault();
    held.add(code);
  };
  const onBlur = () => {
    held.clear();
    shifts.clear();
  };

  target.addEventListener('click', onClick);
  document.addEventListener('mousemove', onMove);
  globalThis.addEventListener('keydown', onKey);
  globalThis.addEventListener('keyup', onKey);
  globalThis.addEventListener('blur', onBlur);

  return {
    read() {
      const {
        walk,
        strafe,
        yawBy,
        elevationBy,
        running,
        use: tapped,
      } = touch.read();
      const input: Input = {
        walk,
        strafe,
        turnKeys: 0,
        tiltKeys: 0,
        yawBy: turn + yawBy,
        elevationBy: tilt + elevationBy,
        running: running || pace.runsUnheld !== shifts.size > 0,
        use: presses.has('use') || tapped,
        fire: presses.has('fire'),
        view: presses.has('view'),
        answer,
        slot,
        goTo,
        // The page's to say.
        isLowered: false,
        told: null,
        match: null,
        left: null,
        successor: null,
      };
      for (const code of held) {
        const { axis, sign } = AXES[code];
        input[axis] += sign;
      }
      turn = 0;
      tilt = 0;
      presses.clear();
      answer = null;
      slot = null;
      goTo = null;
      return input;
    },
    shifted: () => shifted,
    say: (said) => {
      answer = said;
    },
    press: (what) => {
      presses.add(what);
    },
    dispose() {
      stopRecalling();
      touch.dispose();
      target.removeEventListener('click', onClick);
      document.removeEventListener('mousemove', onMove);
      globalThis.removeEventListener('keydown', onKey);
      globalThis.removeEventListener('keyup', onKey);
      globalThis.removeEventListener('blur', onBlur);
      if (locked()) document.exitPointerLock();
    },
  };
}
