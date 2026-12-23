'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';

import {
  isViewers,
  type Lots,
  roomKey,
  type Signed,
  type SignKind,
} from '@/cube/entities/world';
import { Atlas, type AtlasCopy } from '@/cube/features/atlas';
import type { InHand } from '@/cube/features/player';

import type COPY from '../config/messages/en.json';
import type { MatchesPrompt } from '../lib/matches-prompt';
import { PLAY_QUERY } from '../lib/play';
import { startOf } from '../lib/start';
import { AccountDialog, type AccountWorded } from './account-dialog';
import classes from './cube.module.scss';
import type { Selling } from './cube-mesh';
import { FrameRate } from './frame-rate';
import { GiftLine } from './gift-line';
import { Hint } from './hint';
import { Inventory } from './inventory';
import type { PillCopy, PillPrompt } from './pill-prompt';
import type { QualityWay } from './quality';
import { SaleOffer } from './sale-offer';
import { TouchControls } from './touch-controls';
import { useTouchScreen } from './touch-screen';
import { useAccount } from './use-account';
import { useInventory } from './use-inventory';
import { usePurchase } from './use-purchase';
import { useTold, world } from './use-world';
import { walk } from './walk';
import type { Walk, Way } from './walk-contract';

/** What a question's answers are pressed by, off a touch screen. */
const KEYS = { yes: 'Y', no: 'N' };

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
  matches: (typeof COPY)['matches'];
  /** The inventory's words. */
  inventory: (typeof COPY)['inventory'];
  /** The line shown by a closed door the hand would open. */
  door: (typeof COPY)['door'];
  /** A for-sale room's sign, hint and offer. */
  offer: Selling['copy'];
  /** The line said when a day's cubles come in. */
  gift: string;
  /** Why the world did not do what the player asked. */
  denials: (typeof COPY)['denials'];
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
  matches: matchesLines,
  inventory: inventoryCopy,
  door: doorCopy,
  offer: offerCopy,
  account: accountCopy,
  gift: giftLine,
  denials,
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
  const inventory = useInventory(hold, isHeld);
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
  const viewer = held.identity?.id ?? null;
  const { altered, purse, gift } = useTold();
  const { sold } = altered;
  const lotsRef = useRef<Lots>({ sold, viewer });
  const purchase = usePurchase(denials);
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
    purchase.forget();
  };

  const closeAccount = () => {
    offeringRef.current = false;
    setAccountOpen(false);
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

  // A login, a logout or anything anybody changed redraws the rooms.
  useEffect(() => {
    lotsRef.current = { sold, viewer };
    sceneRef.current?.refresh();
  }, [altered, sold, viewer]);

  useEffect(() => world.attend(), []);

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
          { copy: offerCopy, lots: () => lotsRef.current },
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
  }, [offerCopy, visit, openInventory, isHeld]);

  if (lost) return <p className={classes['notice']}>{nowhere}</p>;
  if (missing) return <p className={classes['notice']}>{unsupported}</p>;
  const matchesCopy = { ...matchesLines, refused: denials };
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
  /** The offer as it now stands: its room may have been sold while it is open. */
  const standing = (): Signed | null => {
    if (offer === null) return null;
    const key = roomKey(offer.room);
    if (!sold.has(key)) return offer;
    const kind = isViewers({ sold, viewer }, key) ? 'yours' : 'theirs';
    return { ...offer, sign: { ...offer.sign, kind } };
  };
  /** The line for what a press does where no pill is in question. */
  const pressHint =
    inReach === 'yours'
      ? hints.offer.hintYours
      : inReach === 'theirs'
        ? hints.offer.hintTheirs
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
      <GiftLine {...{ gift }} copy={giftLine} onSaid={world.thanked} />
      <Atlas {...{ here, touch }} copy={hints.atlas} />
      <Hint
        prompt={offer === null && !inventoryOpen ? matches : null}
        {...{ pill }}
        isHandsUp={match !== null}
        copy={hints}
        {...pick(offerCopy, 'cubles')}
        answers={touch ? tapped.answers : KEYS}
        onAnswer={(said) => {
          sceneRef.current?.answer(said);
        }}
      >
        {offer === null ? pressHint : ''}
      </Hint>
      {touch && !toldControls && free && (
        <TouchControls
          copy={controls}
          onShown={() => {
            setToldControls(true);
          }}
        />
      )}
      <SaleOffer
        {...pick(purchase, 'asking', 'refusal')}
        offer={standing()}
        {...pick(denials, 'away')}
        known={viewer !== null}
        balance={purse?.balance ?? null}
        onBuy={() => {
          if (offer !== null) purchase.buy(offer);
        }}
        onSignIn={() => {
          closeOffer();
          openAccount();
        }}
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
