'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';

import type { Lots, SignKind } from '@/cube/entities/world';
import { Atlas } from '@/cube/features/atlas';

import type COPY from '../config/messages/en.json';
import type { MatchesPrompt } from '../lib/matches-prompt';
import { PLAY_QUERY } from '../lib/play';
import { writeNowhere } from '../lib/start';
import { AccountDialog, type AccountWorded } from './account-dialog';
import classes from './cube.module.scss';
import { onEscape } from './escape';
import { FrameRate } from './frame-rate';
import { HandButtons } from './hand-buttons';
import { Hint } from './hint';
import { type HintsCopy, hintsWorded, pressHint } from './hints-worded';
import { Inventory } from './inventory';
import { MatchCount } from './match-count';
import { MatchboxRow } from './matchbox-row';
import type { PillPrompt } from './pill-prompt';
import type { QualityWay } from './quality';
import { SaleOffer } from './sale-offer';
import { SpentLine, type WithTold } from './spent-line';
import { ToldLine } from './told-line';
import { TouchControls } from './touch-controls';
import { useTouchScreen } from './touch-screen';
import { useAccount } from './use-account';
import { useDying } from './use-dying';
import { useInventory } from './use-inventory';
import { useMatchboxes } from './use-matchboxes';
import { useOffer } from './use-offer';
import { type Gone, startOfVisit, useVisit } from './use-visit';
import { useTold, world } from './use-world';
import { Veil } from './veil';
import { walk } from './walk';
import type { Walk, Way } from './walk-contract';

/** What a question's answers are pressed by, off a touch screen. */
const KEYS = { yes: 'Y', no: 'N' };

/** Puts away nothing, before the first render has something to. */
const NOTHING_OPEN = (): void => undefined;

type CubeCanvasProps = AccountWorded &
  Gone &
  WithTold &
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
  gone,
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
  /** Whether the walk has drawn a frame: what a player is to read waits for that. */
  const [isDrawn, setIsDrawn] = useState(false);
  /** The kind of the sign in reach, if one is. */
  const [inReach, setInReach] = useState<SignKind | null>(null);
  /** Whether the hand would open a closed door. */
  const [door, setDoor] = useState(false);
  /** What a press does where the body stands, a sign in reach aside. */
  const [way, setWay] = useState<Way | QualityWay | null>(null);
  const [pill, setPill] = useState<PillPrompt | null>(null);
  const [matches, setMatches] = useState<MatchesPrompt | null>(null);
  const { isHandsUp, out, presses, hooks: boxHooks } = useMatchboxes();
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
    carry,
    open: openOwnInventory,
    close: closeInventory,
    opened: inventoryOpen,
  } = inventory;
  const [accountOpen, setAccountOpen] = useState(false);
  const openAccount = useCallback(() => {
    hold(true);
    setAccountOpen(true);
  }, [hold]);
  const held = useAccount(openAccount);
  const viewer = held.identity?.id ?? null;
  const { altered, purse, gift, tax } = useTold();
  const { sold } = altered;
  const lotsRef = useRef<Lots>({ sold, viewer });
  const lots = useCallback(() => lotsRef.current, []);
  const { open: openOffer, sale } = useOffer({ sold, viewer }, denials, hold);
  const { offer, onClose: closeOffer } = sale;
  const sceneRef = useRef<Walk | null>(null);
  const [visit, setVisit] = useVisit({ gone });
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
    startOfVisit(visit, query)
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
          { copy: offerCopy, lots },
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
            ...boxHooks,
            openInventory,
            carry,
            setFree,
            open: openOffer,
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
        if (sceneRef.current === begun) setIsDrawn(true);
      })
      .catch(setFailure);
    return () => {
      live = false;
      sceneRef.current?.dispose();
      sceneRef.current = null;
      setFloor(null);
      setIsDrawn(false);
    };
  }, [
    offerCopy,
    lots,
    visit,
    setVisit,
    openOffer,
    openInventory,
    carry,
    openAccount,
    isHeld,
    setDying,
    lift,
    boxHooks,
  ]);

  if (lost) return <p className={classes['notice']}>{nowhere}</p>;
  if (missing) return <p className={classes['notice']}>{unsupported}</p>;
  /** Whether the hands are the player's to use, with nothing over the walk. */
  const isPlaying = free && !paused && !inventoryOpen;
  const boxes = inventory.held?.matchboxes ?? [];
  const hints = hintsWorded(touch, hintsCopy);
  /** Whether what was paid is told over the walk: seen, indoors and with no menu on it. */
  const isRead = isDrawn && floor !== null && !paused;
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
      {isRead && <SpentLine {...pick(offerCopy, 'cubles')} told={toldCopy} />}
      <Atlas {...{ here, lots, touch }} copy={hints.atlas} />
      <Hint
        prompt={offer === null && !inventoryOpen ? matches : null}
        tax={isRead ? tax : null}
        onTaxShown={world.taxShown}
        {...{ pill, isHandsUp }}
        copy={hints}
        {...pick(offerCopy, 'cubles')}
        answers={touch ? tapped.answers : KEYS}
        onAnswer={(said) => {
          sceneRef.current?.answer(said);
        }}
        onAway={() => {
          if (!isHeld()) sceneRef.current?.order('away');
        }}
      >
        {offer === null ? pressHint(hints, { inReach, atDoor: door, way }) : ''}
      </Hint>
      <MatchboxRow {...{ boxes, presses, out }} />
      {isPlaying && (
        <MatchCount
          {...{ boxes, out }}
          spoken={inventoryCopy.matchbox.counted}
        />
      )}
      {touch && isPlaying && out !== null && (
        <HandButtons
          copy={tapped.hands}
          onPress={(what) => {
            sceneRef.current?.press(what);
          }}
        />
      )}
      {touch && !toldControls && free && (
        <TouchControls
          copy={controls}
          onShown={() => {
            setToldControls(true);
          }}
        />
      )}
      <SaleOffer
        {...sale}
        {...pick(denials, 'away')}
        known={viewer !== null}
        balance={purse?.balance ?? null}
        onSignIn={() => {
          closeOffer();
          openAccount();
        }}
        copy={offerCopy}
      />
      <Inventory
        {...pick(inventory, 'opened', 'held')}
        copy={inventoryCopy}
        {...pick(offerCopy, 'cubles')}
        onClose={closeInventory}
        {...{ out }}
        {...pick(accountCopy, 'sins')}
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
