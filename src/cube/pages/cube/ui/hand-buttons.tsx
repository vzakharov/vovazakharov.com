import { Eye, Flame } from 'lucide-react';

import { cx } from '@/kernel/shared/lib/class-names';

import type { Press } from '@/cube/features/player';

import type COPY from '../config/messages/en.json';
import classes from './hand-buttons.module.scss';

type HandButtonsProps = {
  copy: (typeof COPY)['tapped']['hands'];
  onPress: (what: Press) => void;
};

/**
 * A touch screen's buttons for what is in the hands, by the right thumb, clear
 * of the map and the line under the view. They answer a finger landing on them,
 * whatever another does meanwhile: a click comes of the first finger down
 * alone.
 */
export function HandButtons({ copy, onPress }: HandButtonsProps) {
  return (
    <div className={classes['hands']}>
      <button
        type="button"
        className={cx(classes['button'], classes['view'])}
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
    </div>
  );
}
