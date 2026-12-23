'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';

import {
  type Holdings,
  priceOf,
  roomKey,
  type Signed,
  type SignKind,
} from '@/cube/entities/world';
import { buy as buyRoom } from '@/cube/features/account';
import { Atlas, type AtlasCopy } from '@/cube/features/atlas';
import type { InHand, Said } from '@/cube/features/player';

import type COPY from '../config/messages/en.json';
import type { MatchesPrompt } from '../lib/matches-prompt';
import { PLAY_QUERY } from '../lib/play';
import { startOf } from '../lib/start';
import type { WorldLink } from '../lib/world-link';
import { AccountDialog, type AccountWorded } from './account-dialog';
import classes from './cube.module.scss';
import type { Selling } from './cube-mesh';
import { FrameRate } from './frame-rate';
import { Inventory } from './inventory';
import { type MatchesCopy, MatchesLine } from './matches-line';
import type { PillCopy, PillPrompt } from './pill-prompt';
import type { QualityWay } from './quality';
import { SaleOffer } from './sale-offer';
import { TouchControls } from './touch-controls';
import { useTouchScreen } from './touch-screen';
import { useAccount } from './use-account';
import { useInventory } from './use-inventory';
import { walk } from './walk';
import type { Walk, Way } from './walk-contract';

type CubeCanvasProps = AccountWorded & {
  /** The canvas's accessible name. */
  canvas: string;
  /** The one line shown where the browser has no WebGPU. */
  unsupported: string;
  /** The floor the eye stands on, `{floor}` its number. */
  floor: string;
  /** The one line shown when the URL's fragment leads nowhere. */
  nowhere: string;
  /** The hint for each way, a sign's and a pill's taking its place first. */
  ways: Record<Way | QualityWay, string>;
  /** The lines shown by a pill in reach and by one in the hand. */
  pill: PillCopy;
  /** The lines about a matchbox, a mannequin and the match between them. */
  matches: MatchesCopy;
  /** The inventory's words. */
  inventory: (typeof COPY)['inventory'];
  /** The world the players share. */
  world: WorldLink;
  /** The line shown by a closed door the hand would open. */
  door: (typeof COPY)['door'];
  /** A for-sale room's sign, hint and offer. */
  offer: Selling['copy'];
  /** The hints a touch screen words as taps, in place of the keys'. */
  tapped: (typeof COPY)['tapped'];
  /** What each part of a touch screen does, shown a while on one. */
  controls: (typeof COPY)['controls'];
  /** The map's names and lines. */
  atlas: AtlasCopy;
  /** Whether the menu is over the walk, which holds the body still. */
  paused: boolean;
  /**
   * Asks for the menu: Escape pressed with the pointer free and no dialog
   * open, or, on a touch screen, which has no Escape, its menu button.
   */
  onMenu: () => void;
};

/** The canvas the cube draws into, filling the viewport. */
export function CubeCanvas({
  canvas: label,
  unsupported,
  floor: floorLine,
  nowhere,
  ways,
  pill: pillCopy,
  matches: matchesCopy,
  inventory: inventoryCopy,
  world,
  door: doorCopy,
  offer: offerCopy,
  account: accountCopy,
  tapped,
  controls,
  atlas: atlasCopy,
  paused,
  onMenu,
}: CubeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  const [missing, setMissing] = useState(false);
  const [lost, setLost] = useState(false);
  // Set every frame, which re-renders only on a new floor or reach: React
  // drops a set to the value the state already holds.
  const [floor, setFloor] = useState<number | null>(null);
  /** The kind of the sign in reach, if one is. */
  const [inReach, setInReach] = useState<SignKind | null>(null);
  /** Whether the hand would open a closed door. */
  const [door, setDoor] = useState(false);
  /** What a press does where the body stands, a sign in reach aside. */
  const [way, setWay] = useState<Way | QualityWay | null>(null);
  const [pill, setPill] = useState<PillPrompt | null>(null);
  const [matches, setMatches] = useState<MatchesPrompt | null>(null);
  const [match, setMatch] = useState<InHand['state'] | null>(null);
  const touch = useTouchScreen();
  /** Whether a touch screen's controls have been shown their while. */
  const [toldControls, setToldControls] = useState(false);
  /** Whether the body answers the controls: awake, and no scene playing. */
  const [free, setFree] = useState(false);
  /** Whether a dialog is open, read by every frame. */
  const offeringRef = useRef(false);
  const pausedRef = useRef(paused);
  const hold = useCallback((still: boolean) => {
    offeringRef.current = still;
  }, []);
  const isHeld = useCallback(
    () => offeringRef.current || pausedRef.current,
    [],
  );
  const inventory = useInventory(world, hold, isHeld);
  const {
    openWith: openInventory,
    open: openOwnInventory,
    close: closeInventory,
    opened: inventoryOpen,
  } = inventory;
  const [offer, setOffer] = useState<Signed | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const openAccount = () => {
    offeringRef.current = true;
    setAccountOpen(true);
  };
  const held = useAccount(openAccount);
  const {
    identity,
    wallet: { holdings, balance },
  } = held;
  /** The rooms the player holds, each where its sign hung, read by every mesh build. */
  const holdingsRef = useRef<Holdings>(holdings);
  const sceneRef = useRef<Walk | null>(null);
  /** Counts the browser's steps through history, each a walk from its URL. */
  const [visit, setVisit] = useState(0);
  // Stable, so the meter's window does not restart on every render here.
  const passTimes = useCallback(
    () => sceneRef.current?.passTimes() ?? null,
    [],
  );
  const timing = useCallback((on: boolean) => {
    sceneRef.current?.timing(on);
  }, []);
  const here = useCallback(() => sceneRef.current?.here() ?? null, []);
  // Thrown while rendering, so the route's error boundary shows it.
  if (failure !== null) throw failure;

  const closeOffer = () => {
    offeringRef.current = false;
    setOffer(null);
  };

  const closeAccount = () => {
    offeringRef.current = false;
    setAccountOpen(false);
  };

  const buy = () => {
    if (offer === null) return;
    const { room, sign } = offer;
    const { at, facing, onPost } = sign;
    buyRoom(roomKey(room), { at, facing, onPost }, priceOf(room.n));
    setOffer({ room, sign: { ...sign, kind: 'yours' } });
  };

  const onMenuRef = useRef(onMenu);
  useEffect(() => {
    pausedRef.current = paused;
    onMenuRef.current = onMenu;
  });

  // While the pointer is held, the browser takes Escape to free it, so the
  // menu takes a second one.
  useEffect(() => {
    const escape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.repeat) return;
      if (document.pointerLockElement !== null) return;
      if (offeringRef.current || pausedRef.current) return;
      onMenuRef.current();
    };
    globalThis.addEventListener('keydown', escape);
    return () => {
      globalThis.removeEventListener('keydown', escape);
    };
  }, []);

  // A login, a logout or a purchase redraws the signs.
  useEffect(() => {
    holdingsRef.current = holdings;
    sceneRef.current?.refresh();
  }, [holdings]);

  /** A question's answer as a button, named by its key or, on a touch screen, by what it does. */
  const answerKey = (said: Said, key: string) => (
    <button
      type="button"
      className={classes['key']}
      onClick={() => {
        sceneRef.current?.answer(said);
      }}
    >
      {key}
    </button>
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    const query = new URLSearchParams(globalThis.location.search);
    let live = true;
    startOf(query, globalThis.location.hash.slice(1))
      .then((start) => {
        if (!live) return;
        if (start === null) {
          setLost(true);
          return;
        }
        sceneRef.current = walk(
          canvas,
          start,
          query.has(PLAY_QUERY),
          { copy: offerCopy, bought: () => holdingsRef.current },
          world,
          {
            setFloor,
            setFailure,
            setMissing,
            setInReach,
            setDoor,
            setWay: (next) => {
              setWay(sceneRef.current?.hinted(next) ?? next);
            },
            setPill,
            setMatches,
            setMatch,
            openInventory,
            setFree,
            open: (signed) => {
              offeringRef.current = true;
              setOffer(signed);
            },
            offering: isHeld,
          },
        );
      })
      .catch(setFailure);
    // Back from a portal's far side leads to where the walk went through it.
    const revisit = (): void => {
      setVisit((count) => count + 1);
    };
    globalThis.addEventListener('popstate', revisit);
    return () => {
      live = false;
      globalThis.removeEventListener('popstate', revisit);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [offerCopy, visit, world, openInventory, isHeld]);

  if (lost) return <p className={classes['notice']}>{nowhere}</p>;
  if (missing) return <p className={classes['notice']}>{unsupported}</p>;
  // A phone has no Shift, so the run's key goes untold on one.
  const hints = touch
    ? {
        ways: { ...ways, ...tapped.ways, run: '' },
        pill: { ...pillCopy, ...tapped.pill },
        matches: { ...matchesCopy, ...tapped.matches },
        door: { ...doorCopy, ...tapped.door },
        offer: { ...offerCopy, ...tapped.offer },
        atlas: { ...atlasCopy, ...tapped.atlas },
      }
    : {
        ways,
        pill: pillCopy,
        matches: matchesCopy,
        door: doorCopy,
        offer: offerCopy,
        atlas: atlasCopy,
      };
  /** The line for what a press does where no pill is in question. */
  const pressHint =
    inReach === 'yours'
      ? hints.offer.hintYours
      : inReach === null
        ? door
          ? hints.door.open
          : way === null
            ? ''
            : hints.ways[way]
        : hints.offer.hint;
  return (
    <>
      <canvas
        ref={canvasRef}
        className={classes['cube']}
        aria-label={label}
        tabIndex={0}
      />
      {floor !== null && (
        <p className={classes['floor']} aria-live="polite">
          {fillSlots(floorLine, { floor })}
        </p>
      )}
      {touch && free && !paused && (
        <div className={classes['corner']}>
          <button type="button" className={classes['menu']} onClick={onMenu}>
            {tapped.menu}
          </button>
          <button
            type="button"
            className={classes['menu']}
            onClick={openOwnInventory}
          >
            {inventoryCopy.title}
          </button>
        </div>
      )}
      <FrameRate {...{ passTimes, timing }} />
      <Atlas {...{ here, touch }} copy={hints.atlas} />
      <p className={classes['hint']} aria-live="polite">
        {pill === 'ask' ? (
          fillSlots(hints.pill.ask, {
            yes: answerKey('yes', touch ? tapped.answers.yes : 'Y'),
            no: answerKey('no', touch ? tapped.answers.no : 'N'),
          })
        ) : matches !== null && offer === null && !inventoryOpen ? (
          <MatchesLine
            prompt={matches}
            copy={hints.matches}
            {...pick(offerCopy, 'cubles')}
          />
        ) : pill === null ? (
          offer === null ? (
            pressHint
          ) : (
            ''
          )
        ) : (
          hints.pill[pill]
        )}
      </p>
      {touch && !toldControls && free && (
        <TouchControls
          copy={controls}
          onShown={() => {
            setToldControls(true);
          }}
        />
      )}
      <SaleOffer
        {...{ offer }}
        balance={identity === null ? null : balance}
        onBuy={buy}
        onClose={closeOffer}
        copy={offerCopy}
      />
      <Inventory
        {...pick(inventory, 'opened', 'held')}
        copy={inventoryCopy}
        {...pick(offerCopy, 'cubles')}
        onClose={closeInventory}
        {...{ match }}
        onOrder={(order) => {
          sceneRef.current?.order(order);
          closeInventory();
          // A click on the canvas is what takes the pointer back.
          canvasRef.current?.click();
        }}
      />
      <AccountDialog
        opened={accountOpen}
        account={held}
        copy={accountCopy}
        {...pick(offerCopy, 'cubles')}
        onClose={closeAccount}
      />
    </>
  );
}
