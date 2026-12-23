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
import { Atlas } from '@/cube/features/atlas';
import type { InHand } from '@/cube/features/player';

import type COPY from '../config/messages/en.json';
import type { MatchesPrompt } from '../lib/matches-prompt';
import { PLAY_QUERY } from '../lib/play';
import { backFrom, fallenAt } from '../lib/rising';
import { type Start, startOf, writeNowhere } from '../lib/start';
import { AccountDialog, type AccountWorded } from './account-dialog';
import classes from './cube.module.scss';
import { onEscape } from './escape';
import { FrameRate } from './frame-rate';
import { Hint } from './hint';
import { type HintsCopy, hintsWorded, pressHint } from './hints-worded';
import { Inventory } from './inventory';
import type { PillPrompt } from './pill-prompt';
import type { QualityWay } from './quality';
import { SaleOffer } from './sale-offer';
import { ToldLine } from './told-line';
import { TouchControls } from './touch-controls';
import { useTouchScreen } from './touch-screen';
import { useAccount } from './use-account';
import { useDying } from './use-dying';
import { useInventory } from './use-inventory';
import { usePurchase } from './use-purchase';
import { usePutAway } from './use-put-away';
import { useTold, world } from './use-world';
import { Veil } from './veil';
import { walk } from './walk';
import type { Walk, Way } from './walk-contract';

/** What a question's answers are pressed by, off a touch screen. */
const KEYS = { yes: 'Y', no: 'N' };

/** Puts away nothing, before the first render has something to. */
const NOTHING_OPEN = (): void => undefined;

type CubeCanvasProps = AccountWorded &
  HintsCopy & {
    /** The canvas's accessible name. */
    canvas: string;
    /** The one line shown where the browser has no WebGPU. */
    unsupported: string;
    /** The floor the eye stands on, `{floor}` its number. */
    floor: string;
    /** The one line shown when the URL's fragment leads nowhere. */
    nowhere: string;
    /** The inventory's words. */
    inventory: (typeof COPY)['inventory'];
    /** The lines that come up by themselves. */
    told: (typeof COPY)['told'];
    /** What each part of a touch screen does, shown a while on one. */
    controls: (typeof COPY)['controls'];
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
  inventory: inventoryCopy,
  account: accountCopy,
  told: toldCopy,
  controls,
  paused,
  onMenu,
  ...hintsCopy
}: CubeCanvasProps) {
  const { offer: offerCopy, denials, tapped } = hintsCopy;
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
  const putAwayRef = useRef(NOTHING_OPEN);
  const { dying, setDying, lift, isDyingRef } = useDying(putAwayRef);
  /** Whether a dialog is open, read by every frame. */
  const offeringRef = useRef(false);
  const pausedRef = useRef(paused);
  const hold = useCallback((still: boolean) => {
    offeringRef.current = still;
  }, []);
  const isHeld = useCallback(
    () => offeringRef.current || pausedRef.current || isDyingRef.current,
    [isDyingRef],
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
  const openAccount = useCallback(() => {
    hold(true);
    setAccountOpen(true);
  }, [hold]);
  const held = useAccount(openAccount);
  const viewer = held.identity?.id ?? null;
  const { altered, purse, gift } = useTold();
  const { sold } = altered;
  const lotsRef = useRef<Lots>({ sold, viewer });
  const lots = useCallback(() => lotsRef.current, []);
  const purchase = usePurchase(denials);
  const sceneRef = useRef<Walk | null>(null);
  const putAway = usePutAway(sceneRef, isHeld);
  /** The walk under way: from `start`, or, given none, from its URL; `opens`, the page's first. */
  const [visit, setVisit] = useState<{ start: Start | null; opens: boolean }>({
    start: null,
    opens: true,
  });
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
    putAwayRef.current = () => {
      closeOffer();
      closeAccount();
      closeInventory();
    };
  });

  // While the pointer is held, the browser takes Escape to free it, so the
  // menu takes a second one.
  useEffect(
    () =>
      onEscape(() => {
        if (document.pointerLockElement !== null) return;
        if (isHeld()) return;
        onMenuRef.current();
      }),
    [isHeld],
  );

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
    const starting = async (): Promise<Start | null> => {
      if (visit.start !== null) return visit.start;
      const { death, left } = world.told();
      if (death !== null) return fallenAt(death);
      const start = await startOf(query, globalThis.location.hash.slice(1));
      return start === null || left === null || !visit.opens
        ? start
        : backFrom(start, left);
    };
    starting()
      .then(async (start) => {
        if (!live) return;
        if (start === null) {
          setLost(true);
          return;
        }
        const begun = walk(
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
            signIn: openAccount,
            offering: isHeld,
            setDying,
            rise: (from) => {
              writeNowhere();
              setVisit({ start: from, opens: false });
            },
          },
        );
        sceneRef.current = begun;
        await lift(begun);
      })
      .catch(setFailure);
    // Back from a portal's far side leads to where the walk went through it.
    const revisit = (): void => {
      setVisit({ start: null, opens: false });
    };
    globalThis.addEventListener('popstate', revisit);
    return () => {
      live = false;
      globalThis.removeEventListener('popstate', revisit);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [offerCopy, visit, openInventory, openAccount, isHeld, setDying, lift]);

  if (lost) return <p className={classes['notice']}>{nowhere}</p>;
  if (missing) return <p className={classes['notice']}>{unsupported}</p>;
  const hints = hintsWorded(touch, hintsCopy);
  /** The offer as it now stands: its room may have been sold while it is open. */
  const standing = (): Signed | null => {
    if (offer === null) return null;
    const key = roomKey(offer.room);
    if (!sold.has(key)) return offer;
    const kind = isViewers({ sold, viewer }, key) ? 'yours' : 'theirs';
    return { ...offer, sign: { ...offer.sign, kind } };
  };
  const drawn = (
    <canvas
      ref={canvasRef}
      className={classes['cube']}
      aria-label={label}
      tabIndex={0}
    />
  );
  const veil = <Veil {...{ dying }} />;
  // Nothing stands between a player and their death.
  if (dying === 'seen' || dying === 'dark') {
    return (
      <>
        {drawn}
        {veil}
      </>
    );
  }
  return (
    <>
      {drawn}
      {veil}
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
      <ToldLine
        {...{ gift }}
        isHome={visit.start?.ashore === null}
        copy={toldCopy}
        onThanked={world.thanked}
      />
      <Atlas {...{ here, lots, touch }} copy={hints.atlas} />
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
        onAway={putAway}
      >
        {offer === null ? pressHint(hints, { inReach, atDoor: door, way }) : ''}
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
