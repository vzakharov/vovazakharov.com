import { Flame } from 'lucide-react';

import type { Press } from '@/cube/features/player';

import type COPY from '../config/messages/en.json';
import classes from './hand-buttons.module.scss';

type HandButtonsProps = {
  copy: (typeof COPY)['tapped']['hands'];
  onPress: (what: Press) => void;
};

/**
 * A touch screen's button for what is in the hands, by the right thumb, clear
 * of the line under the view. It answers a finger landing on it, whatever
 * another does meanwhile: a click comes of the first finger down alone.
 */
export function HandButtons({ copy, onPress }: HandButtonsProps) {
  return (
    <div className={classes['hands']}>
      <button
        type="button"
        className={classes['fire']}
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
