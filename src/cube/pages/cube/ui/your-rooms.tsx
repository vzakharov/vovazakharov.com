'use client';

import { useEffect, useRef, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';
import type { Labeled, WithKey, WithOnClose } from '@/kernel/shared/typings';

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
import type { RoomPictures } from './room-pictures';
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

/**
 * The pictures of the rooms, opened once their code has come: null until then,
 * and `none` in a browser that draws none.
 */
function usePictures(
  copy: YourRoomsProps['offer'],
): RoomPictures | 'none' | null {
  const [pictures, setPictures] = useState<RoomPictures | 'none' | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  // Thrown while rendering, so the route's error boundary shows it.
  if (failure !== null) throw failure;
  useEffect(() => {
    let opened: RoomPictures | null = null;
    let isLeft = false;
    import('./room-pictures')
      .then(({ openRoomPictures }) => {
        if (isLeft) return;
        opened = openRoomPictures({
          copy,
          ...pick(world, 'altered'),
          lots,
          onError: setFailure,
          onUnsupported: () => {
            setPictures('none');
          },
        });
        setPictures(opened);
      })
      .catch(setFailure);
    return () => {
      isLeft = true;
      opened?.dispose();
    };
  }, [copy]);
  return pictures;
}

/** The live picture of what `pose` sees. */
function Picture({
  pictures,
  label,
  pose,
}: Posed & Labeled & { pictures: RoomPictures | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null || pictures === null) return;
    return pictures.hang(canvas, pose);
  }, [pictures, pose]);
  return (
    <canvas ref={canvasRef} className={classes['picture']} aria-label={label} />
  );
}

/**
 * The rooms the player owns, each a live picture and a press that goes there
 * for the tax on it; the one they stand in says so.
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
  const holdings = purse?.holdings;
  const pictures = usePictures(offer);
  const { asking, refusal, ask } = useAsked(denials);
  const [chosen, setChosen] = useState<string | null>(null);
  /** The room the player's body is in: nothing moves it while this is open. */
  const [here] = useState(world.standsIn);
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialogRef.current?.showModal();
    return cover();
  }, []);

  const go = ({ key, start }: Homely): void => {
    setChosen(key);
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
        <ul className={classes['cards']}>
          {homes.all.map((home) => {
            const { key, room, pose } = home;
            const isHere = key === here;
            return (
              <li key={key}>
                <button
                  type="button"
                  className={classes['card']}
                  disabled={isHere || asking}
                  aria-busy={asking && key === chosen}
                  onClick={() => {
                    go(home);
                  }}
                >
                  {pictures !== 'none' && (
                    <div className={classes['view']}>
                      <Picture label={copy.picture} {...{ pictures, pose }} />
                      <div className={classes['map']}>
                        <RoomMap label={copy.map} {...{ room, lots }} />
                      </div>
                    </div>
                  )}
                  <strong>
                    {fillSlots(offer.called, { room: calledAs(room) })}
                  </strong>
                  <span>{fillSlots(copy.floor, { floor: room.n })}</span>
                  <span>
                    {isHere
                      ? copy.here
                      : fillSlots(copy.go, {
                          tax: (
                            <Cubles
                              sum={TELEPORT_TAX.home}
                              label={offer.cubles}
                            />
                          ),
                        })}
                  </span>
                </button>
                {key === chosen && refusal !== null && (
                  <p className={classes['refusal']} role="alert">
                    {refusal}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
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
