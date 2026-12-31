import { Mic } from 'lucide-react';

import { cx } from '@/kernel/shared/lib/class-names';

import { type HandlesHold, heldBy } from '@/cube/features/player';

import type { MicShown } from './own-line';
import classes from './talk.module.scss';

type TalkButtonProps = MicShown & HandlesHold;

/** What a finger holds to talk on a screen with no keys, wherever it slides meanwhile. */
export const TalkButton = ({
  label,
  isOpen,
  onDown,
  onUp,
}: TalkButtonProps) => (
  <button
    type="button"
    className={cx(classes['button'], isOpen && classes['open'])}
    aria-label={label}
    aria-pressed={isOpen}
    {...heldBy({ onDown, onUp })}
  >
    <Mic aria-hidden />
  </button>
);
