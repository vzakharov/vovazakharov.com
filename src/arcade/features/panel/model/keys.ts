import { PAD } from '@/arcade/entities/game';

/** What each key holds, by position, so any layout plays. */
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

/** What the key `code` holds down on the panel; undefined for a key that is none of its. */
export const keyed = (code: string): number | undefined => KEYS[code];
