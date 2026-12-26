import { type PointerEvent, type RefObject, useEffect, useState } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import type { Point } from '@/scene/shared/lib/plane';

import { PAD } from '@/arcade/entities/game';
import { pushedTo } from '@/arcade/features/panel';

import type COPY from '../config/messages/en.json';
import type { Leaving } from './arcade-seat';
import classes from './arcade-touch.module.scss';

type ArcadeTouchProps = {
  /** Who sits at the machine. */
  sitting: RefObject<Leaving | null>;
  copy: (typeof COPY)['tapped']['arcade'];
};

/** CSS pixels a thumb strays from where it landed to push the stick full over. */
const REACH = 44;

/** A thumb on the stick: which finger, where it landed, and how far over it has the stick, from -1 to 1. */
type Thumb = { finger: number; landed: Point; over: Point };

const upToOne = (value: number): number => Math.max(-1, Math.min(1, value));

const CENTRED: Point = { x: 0, y: 0 };

/**
 * A touch screen's stick and button for the machine being played: a thumb
 * landing anywhere on the left half has the stick, one anywhere on the right
 * the button, and a button over both steps away from it.
 */
export function ArcadeTouch({ copy, sitting }: ArcadeTouchProps) {
  const [thumb, setThumb] = useState<Thumb | null>(null);
  /** The fingers on the button's half. */
  const [pressing, setPressing] = useState<readonly number[]>([]);
  const { x, y } = thumb?.over ?? CENTRED;
  const bits = pushedTo(x, y) | (pressing.length > 0 ? PAD.button : 0);
  useEffect(() => {
    sitting.current?.hold(bits);
  }, [sitting, bits]);

  const onMove = ({ pointerId, clientX, clientY }: PointerEvent): void => {
    if (thumb?.finger !== pointerId) return;
    const { landed } = thumb;
    setThumb({
      ...thumb,
      over: {
        x: upToOne((clientX - landed.x) / REACH),
        y: upToOne((clientY - landed.y) / REACH),
      },
    });
  };
  const letGo = ({ pointerId }: PointerEvent): void => {
    if (thumb?.finger === pointerId) setThumb(null);
  };
  const release = ({ pointerId }: PointerEvent): void => {
    setPressing((held) => held.filter((id) => id !== pointerId));
  };

  return (
    <div className={classes['panel']}>
      <div
        className={classes['half']}
        aria-label={copy.stick}
        role="application"
        onPointerDown={(event) => {
          const { pointerId: id, clientX, clientY, currentTarget } = event;
          currentTarget.setPointerCapture(id);
          setThumb({
            finger: id,
            landed: { x: clientX, y: clientY },
            over: CENTRED,
          });
        }}
        onPointerMove={onMove}
        onPointerUp={letGo}
        onPointerCancel={letGo}
      >
        <span className={classes['gate']}>
          <span
            className={classes['ball']}
            style={{
              transform: `translate(${String(x * REACH)}px, ${String(y * REACH)}px)`,
            }}
          />
        </span>
      </div>
      <div
        className={classes['half']}
        aria-label={copy.button}
        role="application"
        onPointerDown={({ pointerId, currentTarget }) => {
          currentTarget.setPointerCapture(pointerId);
          setPressing((held) => [...held, pointerId]);
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <span
          className={cx(
            classes['button'],
            pressing.length > 0 && classes['down'],
          )}
        />
      </div>
      <button
        type="button"
        className={classes['leave']}
        onClick={() => sitting.current?.getUp()}
      >
        {copy.leave}
      </button>
    </div>
  );
}
