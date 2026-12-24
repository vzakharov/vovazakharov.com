'use client';

import { useEffect, useRef, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';
import type { WithKey, WithOnClose } from '@/kernel/shared/typings';

import {
  type InRoomOf,
  lookingOut,
  type Lots,
  type Posed,
  roomAt,
  TELEPORT_TAX,
} from '@/cube/entities/world';
import { RoomMap } from '@/cube/features/atlas';
import { plantedWalls } from '@/cube/features/player';

import type COPY from '../config/messages/en.json';
import { homeTo } from '../lib/rising';
import { calledAs } from '../lib/room-called';
import type { Start } from '../lib/start';
import { cover } from './covered';
import { Cubles } from './cubles-mark';
import { RoomPicture, usePictures } from './room-picture';
import { SpentLine, type WithTold } from './spent-line';
import { type Denials, useAsked } from './use-asked';
import { useTold, world } from './use-world';
import classes from './your-rooms.module.scss';

/** What a menu's way to one's rooms is worded by, and where a trip to one of them leads. */
export type WithTrips = WithTold & {
  rooms: (typeof COPY)['rooms'];
  offer: (typeof COPY)['offer'];
  denials: Denials;
  /** The world has taken the player to a room of theirs, for a walk to start there. */
  onGone: (start: Start) => void;
};

type YourRoomsProps = WithTrips & WithOnClose;

/** Where a walk that arrives somewhere starts. */
type Started = { start: Start };

/** One room as the list has it: where one arrives there, and the `pose` its picture is taken from. */
type Homely = Started & Posed & WithKey & InRoomOf;

/** By floor, then by where they are on it. */
const inOrder = ({ room: a }: Homely, { room: b }: Homely): number =>
  a.n - b.n || Number(a.y - b.y) || Number(a.x - b.x);

/** Who has bought which room, as the world has told this page. */
const lots = (): Lots => ({
  ...pick(world.altered(), 'sold'),
  viewer: world.told().player,
});

/** The rooms the player owns, each the same object while they own it. */
function useHomes(): readonly Homely[] {
  const holdings = useTold().purse?.holdings;
  const [homes, setHomes] = useState<{
    of: typeof holdings;
    all: readonly Homely[];
  }>({ of: undefined, all: [] });
  // A sum changed is a new purse; the rooms in it are the same until one is bought.
  if (holdings !== homes.of) {
    const known = new Map(homes.all.map((home) => [home.key, home]));
    const all = [...(holdings ?? [])].map(([key, board]) => {
      const room = roomAt(key);
      return (
        known.get(key) ?? {
          key,
          room,
          start: homeTo(room, board),
          pose: lookingOut(plantedWalls, room),
        }
      );
    });
    setHomes({ of: holdings, all: all.toSorted(inOrder) });
  }
  return homes.all;
}

/**
 * The rooms the player owns, as a game lists what it has saved: a still of
 * each, and beside them the one pointed at, live, which a press goes to for
 * the tax on it. A finger, which points at nothing before it presses, picks a
 * room by its first press.
 */
export function YourRooms({
  rooms: copy,
  offer,
  denials,
  told,
  onGone,
  onClose,
}: YourRoomsProps) {
  const { purse } = useTold();
  const homes = useHomes();
  const pictures = usePictures(offer, lots);
  const { asking, refusal, ask, forget } = useAsked(denials);
  const [picked, setPicked] = useState<string | null>(null);
  /** The room the player's body is in: nothing moves it while this is open. */
  const [here] = useState(world.standsIn);
  const shown =
    homes.find(({ key }) => key === (picked ?? here)) ?? homes[0] ?? null;
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialogRef.current?.showModal();
    return cover();
  }, []);

  const pickOut = ({ key }: Homely): void => {
    if (asking || key === shown?.key) return;
    forget();
    setPicked(key);
  };
  const go = ({ key, start }: Homely): void => {
    if (asking || key === here) return;
    ask({ do: 'go', room: key }, () => {
      onGone(start);
    });
  };
  return (
    <dialog
      ref={dialogRef}
      className={classes['rooms']}
      aria-label={copy.title}
      {...{ onClose }}
    >
      {/* Focusable, so that a key pressed after a click on it is the dialog's. */}
      <div className={classes['body']} tabIndex={-1}>
        <header className={classes['head']}>
          <h2>{copy.title}</h2>
          {purse !== null && (
            <p>
              {fillSlots(offer.held, {
                balance: <Cubles sum={purse.balance} label={offer.cubles} />,
              })}
              <SpentLine isBeside {...pick(offer, 'cubles')} {...{ told }} />
            </p>
          )}
        </header>
        <div className={classes['load']}>
          <ul className={classes['list']}>
            {homes.map((home) => {
              const { key, room, pose } = home;
              return (
                <li key={key}>
                  <button
                    type="button"
                    className={classes['row']}
                    aria-current={home === shown}
                    onPointerEnter={({ pointerType }) => {
                      if (pointerType !== 'touch') pickOut(home);
                    }}
                    onFocus={({ currentTarget }) => {
                      if (currentTarget.matches(':focus-visible'))
                        pickOut(home);
                    }}
                    onClick={() => {
                      if (home === shown) go(home);
                      else pickOut(home);
                    }}
                  >
                    <RoomPicture label={copy.still} {...{ pictures, pose }} />
                    <span className={classes['named']}>
                      <strong>
                        {fillSlots(offer.called, { room: calledAs(room) })}
                      </strong>
                      <span>{fillSlots(copy.floor, { floor: room.n })}</span>
                      {key === here && <span>{copy.here}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {shown !== null && (
            <section className={classes['shown']}>
              {pictures !== 'none' && (
                <div className={classes['view']}>
                  <RoomPicture
                    isLive
                    label={copy.picture}
                    {...{ pictures }}
                    {...pick(shown, 'pose')}
                  />
                  <div className={classes['map']}>
                    <RoomMap
                      label={copy.map}
                      {...{ lots }}
                      {...pick(shown, 'room')}
                    />
                  </div>
                </div>
              )}
              <div className={classes['way']}>
                <p className={classes['named']}>
                  <strong>
                    {fillSlots(offer.called, { room: calledAs(shown.room) })}
                  </strong>
                  <span>{fillSlots(copy.floor, { floor: shown.room.n })}</span>
                </p>
                {shown.key === here ? (
                  <p>{copy.here}</p>
                ) : (
                  <button
                    type="button"
                    className={classes['go']}
                    disabled={asking}
                    aria-busy={asking}
                    onClick={() => {
                      go(shown);
                    }}
                  >
                    {fillSlots(copy.go, {
                      tax: (
                        <Cubles sum={TELEPORT_TAX.home} label={offer.cubles} />
                      ),
                    })}
                  </button>
                )}
                {refusal !== null && (
                  <p className={classes['refusal']} role="alert">
                    {refusal}
                  </p>
                )}
              </div>
            </section>
          )}
        </div>
        <form method="dialog">
          <button type="submit" className={classes['close']}>
            {copy.close}
          </button>
        </form>
      </div>
    </dialog>
  );
}

/** Whether `purse` holds a room to go to. */
export const useOwnsRooms = (): boolean =>
  (useTold().purse?.holdings.size ?? 0) > 0;
