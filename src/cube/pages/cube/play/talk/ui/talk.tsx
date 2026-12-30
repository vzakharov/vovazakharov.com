import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';

import { FIRST_SHARED_FLOOR } from '@/cube/shared/backend-protocol';
import { bindHold } from '@/cube/shared/lib/key-hold';
import { type Mic, openMic } from '@/cube/features/talk';
import { world } from '@/cube/widgets/session';

import type { COPY } from '../../../copy';
import { keyed } from '../../prompts';
import { OwnLine } from './own-line';
import classes from './talk.module.scss';
import { TalkButton } from './talk-button';
import { useOwnLine } from './use-own-line';

/** The key held to talk, by position. */
const TALK_KEY = 'KeyR';

/** What the player is told of talking, one thing at a time. */
type Note = keyof (typeof COPY)['talk']['notes'];

type TalkProps = {
  isSignedIn: boolean;
  /** The floor the eye stands on, null off all of them. */
  floor: number | null;
  /** Whether the body answers the controls, with nothing over the walk. */
  isFree: boolean;
  /** Whether a dialog stops the walk at this moment. */
  isHeld: () => boolean;
  /** Whether there is a button to hold in place of the key. */
  hasButton: boolean;
  copy: (typeof COPY)['talk'];
  /** Asks a guest who would talk to sign in. */
  onGuest: () => void;
};

/**
 * Lets the player talk to those near them while they hold a key or, on a touch
 * screen, a button: the microphone is open for as long, what is said goes out
 * to the world in signs, and the player sees the same signs along the bottom.
 */
export function Talk({
  isSignedIn,
  floor,
  isFree,
  isHeld,
  hasButton,
  copy,
  onGuest,
}: TalkProps) {
  const micRef = useRef<Mic | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  /** Whether the player needs no telling how to talk: they have been told, or have tried. */
  const isToldRef = useRef(false);
  const { canvasRef, write } = useOwnLine();
  const isShared = floor !== null && floor >= FIRST_SHARED_FLOOR;
  const mayTalk = isSignedIn && isShared;

  const letGo = useCallback((): void => {
    micRef.current?.letUp();
  }, []);

  useEffect(() => {
    if (!mayTalk) return;
    const mic = openMic({
      onSaid: (said) => {
        write(said);
        if (world.talk(said)) return;
        letGo();
        setNote('away');
      },
      onOpen: setIsOpen,
      onTrouble: setNote,
    });
    micRef.current = mic;
    return () => {
      micRef.current = null;
      mic.dispose();
    };
  }, [mayTalk, letGo, write]);

  // Whatever comes over the walk ends what is being said.
  useEffect(() => {
    if (!isFree) letGo();
  }, [isFree, letGo]);

  const hold = (): void => {
    if (!isFree || isHeld() || floor === null) return;
    isToldRef.current = true;
    if (!isShared) {
      setNote('high');
    } else if (isSignedIn) {
      setNote(null);
      micRef.current?.hold();
    } else {
      setNote(null);
      onGuest();
    }
  };
  const onDown = useEffectEvent(hold);
  useEffect(
    () =>
      bindHold(TALK_KEY, {
        onDown: () => {
          onDown();
        },
        onUp: letGo,
      }),
    [letGo],
  );

  // The first player met in a room is whom there is to talk to.
  useEffect(
    () =>
      world.onPresence(({ pose, being }) => {
        if (isToldRef.current || pose === null || being !== undefined) return;
        if (pose.room !== world.standsAt()?.room) return;
        isToldRef.current = true;
        setNote('how');
      }),
    [],
  );

  return (
    <>
      <div className={classes['foot']}>
        <OwnLine ref={canvasRef} label={copy.own} {...{ isOpen }} />
        {note !== null && (
          <output
            key={note}
            className={classes['note']}
            onAnimationEnd={() => {
              setNote(null);
            }}
          >
            {keyed(copy.notes[note], { floor: FIRST_SHARED_FLOOR })}
          </output>
        )}
      </div>
      {hasButton && isShared && isFree && (
        <TalkButton
          label={copy.button}
          {...{ isOpen }}
          onDown={hold}
          onUp={letGo}
        />
      )}
    </>
  );
}
