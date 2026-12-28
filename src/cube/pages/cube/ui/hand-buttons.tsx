import { Eye, Flame, Pencil } from 'lucide-react';

import { cx } from '@/kernel/shared/lib/class-names';

import type { Press } from '@/cube/features/player';

import type COPY from '../config/messages/en.json';
import classes from './hand-buttons.module.scss';
import type { Jotting } from './use-sheet';

type HandButtonsProps = Jotting & {
  /** Whether a matchbox is in the hands. */
  hasBox: boolean;
  /** Whether any sheet of paper is in the pocket. */
  hasSheet: boolean;
  copy: (typeof COPY)['tapped']['hands'];
  onPress: (what: Press) => void;
};

/**
 * A touch screen's buttons for what is in the hands and for a sheet in the
 * pocket, by the right thumb, clear of the map and the line under the view.
 * The hands' answer a finger landing on them, whatever another does meanwhile:
 * a click comes of the first finger down alone. The sheet's takes a click,
 * whose end would otherwise fall on the sheet.
 */
export function HandButtons({
  hasBox,
  hasSheet,
  copy,
  onPress,
  onJot,
}: HandButtonsProps) {
  return (
    <div className={classes['hands']}>
      {hasSheet && (
        <button
          type="button"
          className={cx(classes['button'], classes['small'])}
          aria-label={copy.jot}
          onClick={() => {
            onJot(null);
          }}
        >
          <Pencil aria-hidden />
        </button>
      )}
      {hasBox && (
        <>
          <button
            type="button"
            className={cx(classes['button'], classes['small'])}
            aria-label={copy.view}
            onPointerDown={() => {
              onPress('view');
            }}
          >
            <Eye aria-hidden />
          </button>
          <button
            type="button"
            className={cx(classes['button'], classes['fire'])}
            aria-label={copy.fire}
            onPointerDown={() => {
              onPress('fire');
            }}
          >
            <Flame aria-hidden />
          </button>
        </>
      )}
    </div>
  );
}
