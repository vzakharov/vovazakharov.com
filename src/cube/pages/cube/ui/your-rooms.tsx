'use client';

import { useEffect, useRef, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';
import type { WithKey, WithOnClose } from '@/kernel/shared/typings';

import { Cubles } from '@/cube/entities/cuble';
import type { Holdings } from '@/cube/entities/ledger';
import {
  calledAs,
  type InRoomOf,
  type Lots,
  roomAt,
  roomKey,
  type Suite,
  suitesOf,
  taxOf,
} from '@/cube/entities/world';
import { RoomMap } from '@/cube/features/atlas';
import { useTold, world } from '@/cube/widgets/session';

import type COPY from '../config/messages/en.json';
import { backIn } from '../lib/rising';
import { type Taken, takeOf } from '../lib/room-take';
import type { Start } from '../lib/start';
import { cover } from './covered';
import footage from './footage.module.scss';
import { RoomPicture, usePictures } from './room-picture';
import { SpentLine, type WithTold } from './spent-line';
<<<<<<< HEAD
import { TaxToo } from './tax-too';
import { type Denials, useAsked } from './use-asked';
import { useTold, world } from './use-world';
=======
import { useAsked, type WithDenials } from './use-asked';
>>>>>>> origin/main
import classes from './your-rooms.module.scss';

type WithOffer = { offer: (typeof COPY)['offer'] };

/** What a menu's way to one's rooms is worded by, and where a trip to one of them leads. */
export type WithTrips = WithTold &
  WithOffer &
  WithDenials & {
    rooms: (typeof COPY)['rooms'];
    /** The world has taken the player to a room of theirs, for a walk to start there. */
    onGone: (start: Start) => void;
  };

type YourRoomsProps = WithTrips & WithOnClose;

/** Where a walk that arrives somewhere starts. */
type Started = { start: Start };

/**
 * One suite as the list has it: by the room of it one arrives in, with how many
 * rooms it has, and how its picture is taken.
 */
type Homely = Started & WithKey & InRoomOf & Taken & { suite: Suite };

/** By floor, then by where they are on it. */
const inOrder = ({ room: a }: Homely, { room: b }: Homely): number =>
  a.n - b.n || Number(a.y - b.y) || Number(a.x - b.x);

/** Who has bought which room, as the world has told this page. */
const lots = (): Lots => ({
  ...pick(world.altered(), 'sold'),
  viewer: world.told().player,
});

/** Whether `suite` has the room of `key`. */
const holds = ({ suite }: Homely, key: string | null): boolean =>
  suite.some((room) => roomKey(room) === key);

/** The suites the player owns, each the same object until a room joins it. */
function useHomes(): readonly Homely[] {
  const holdings = useTold().purse?.holdings;
  const [homes, setHomes] = useState<{
    of: typeof holdings;
    all: readonly Homely[];
  }>({ of: undefined, all: [] });
  // A sum changed is a new purse; the rooms in it are the same until one is bought.
  if (holdings !== homes.of) {
    const own: Holdings = holdings ?? new Map();
    const all = suitesOf([...own.keys()].map((key) => roomAt(key))).map(
      (suite): Homely => {
        const known = homes.all.find(
          (home) =>
            home.suite.length === suite.length &&
            holds(home, roomKey(suite[0])),
        );
        if (known !== undefined) return known;
        const start = backIn(suite, own);
        const room = pick(start.pose, 'n', 'x', 'y');
        return { key: roomKey(room), room, suite, start, take: takeOf(suite) };
      },
    );
    setHomes({ of: holdings, all: all.toSorted(inOrder) });
  }
  return homes.all;
}

type CalledProps = WithOffer & {
  home: Homely;
  copy: WithTrips['rooms'];
};

/** What a suite is called: by the room one arrives in, its floor, and how many more go with it. */
function Called({ home: { room, suite }, copy, offer }: CalledProps) {
  return (
    <>
      <strong>{fillSlots(offer.called, { room: calledAs(room) })}</strong>
      <span>{fillSlots(copy.floor, { floor: room.n })}</span>
      {suite.length > 1 && (
        <span>{fillSlots(copy.suite, { rooms: suite.length })}</span>
      )}
    </>
  );
}

/**
 * The rooms the player owns, as a game lists what it has saved, those that
 * adjoin being one: a still of each, and beside them the one pointed at, live,
 * which a press goes to for the tax on it. A finger, which points at nothing
 * before it presses, picks one by its first press.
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
  const [here] = useState(() => world.standsAt()?.room ?? null);
  const shown =
    homes.find((home) => holds(home, picked ?? here)) ?? homes[0] ?? null;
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
  const go = (home: Homely): void => {
    const { key, start } = home;
    if (asking || holds(home, here)) return;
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
              const { key, take } = home;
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
                    <RoomPicture label={copy.still} {...{ pictures, take }} />
                    <span className={classes['named']}>
                      <Called {...{ home, copy, offer }} />
                      {holds(home, here) && <span>{copy.here}</span>}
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
                    {...pick(shown, 'take')}
                  />
                  <p className={footage['marks']} aria-hidden>
                    {copy.rec}
                  </p>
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
                  <Called home={shown} {...{ copy, offer }} />
                </p>
                {holds(shown, here) ? (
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
                        <Cubles
                          sum={taxOf({ on: 'teleportation' })}
                          label={offer.cubles}
                        />
                      ),
                    })}
                    <TaxToo
                      price={HOME_TAX}
                      {...pick(offer, 'cubles', 'andTax')}
                    />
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
