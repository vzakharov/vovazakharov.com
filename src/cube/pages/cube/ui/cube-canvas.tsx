'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';
import { pick } from '@/kernel/shared/lib/collections';

import type { Lots, SignKind } from '@/cube/entities/world';
import { Atlas } from '@/cube/features/atlas';
import {
  AccountDialog,
  type AccountWorded,
} from '@/cube/widgets/account-window';
import { useTold, world } from '@/cube/widgets/session';

import type COPY from '../config/messages/en.json';
import type { MatchesPrompt } from '../lib/matches-prompt';
import { PLAY_QUERY } from '../lib/play';
<<<<<<< HEAD
import { backToMenu } from '../lib/start';
import { ArcadeTouch } from './arcade-touch';
=======
import { AccountDialog, type AccountWorded } from './account-dialog';
>>>>>>> origin/main
import { CornerButtons } from './corner-buttons';
import classes from './cube.module.scss';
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
import { SheetInHand } from './sheet-in-hand';
import { SpentLine, type WithTold } from './spent-line';
import { ToldLine } from './told-line';
import { TouchControls } from './touch-controls';
import { useTouchScreen } from './touch-screen';
import { useAccount } from './use-account';
import { useHold, type WithMenu } from './use-hold';
import { useInventory } from './use-inventory';
import { useMatchboxes } from './use-matchboxes';
import { useOffer } from './use-offer';
<<<<<<< HEAD
import { useStill, type WithMenu } from './use-still';
=======
import { useSceneReads } from './use-scene-reads';
import { useSheet } from './use-sheet';
>>>>>>> origin/main
import { useVeil } from './use-veil';
import { type Gone, startOfVisit, useVisit } from './use-visit';
import { Veil } from './veil';
import { walk } from './walk';
import type { Walk, Way } from './walk-contract';

/** What a question's answers are pressed by, off a touch screen. */
const KEYS = { yes: 'Y', no: 'N' };

/** Puts away nothing, before the first render has something to. */
const NOTHING_OPEN = (): void => undefined;

type CubeCanvasProps = AccountWorded &
  Gone &
  WithMenu &
  WithTold &
  WithMenu &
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
    /** What is said over the dark before a walk is drawn. */
    veil: (typeof COPY)['veil'];
    /** What each part of a touch screen does, shown a while on one. */
    controls: (typeof COPY)['controls'];
<<<<<<< HEAD
=======
    /** The words round the sheet of paper a player jots on. */
    jotter: (typeof COPY)['jotter'];
>>>>>>> origin/main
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
  jotter: jotterCopy,
  paused,
  onMenu,
  gone,
  veil: veilCopy,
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
  const { isHandsUp, out, presses, lower, hooks: boxHooks } = useMatchboxes();
  const touch = useTouchScreen();
  /** Whether a touch screen's controls have been shown their while. */
  const [toldControls, setToldControls] = useState(false);
  /** Whether the body answers the controls: awake, and no scene playing. */
  const [free, setFree] = useState(false);
  const putAwayRef = useRef(NOTHING_OPEN);
  const { veiled, isVeiled, isVeiledRef, setDying, cover, lift } =
    useVeil(putAwayRef);
<<<<<<< HEAD
  const { hold, isHeld } = useStill({ paused, onMenu }, isVeiledRef);
=======
  const { hold, isHeld } = useHold({ paused, onMenu }, isVeiledRef);
  const {
    hasSheet,
    out: sheetOut,
    shown: sheetShown,
    hooks: sheetHooks,
    jot,
  } = useSheet(hold, isHeld);
>>>>>>> origin/main
  const inventory = useInventory(hold, isHeld);
  const {
    openWith: openInventory,
    carry,
    open: openOwnInventory,
    close: closeInventory,
    opened: inventoryOpen,
  } = inventory;
  const {
    held,
    opened: accountOpen,
    open: openAccount,
    close: closeAccount,
  } = useAccount(hold);
  const viewer = held.identity?.id ?? null;
  const told = useTold();
  const { altered, purse, gift } = told;
  const { sold } = altered;
  const lotsRef = useRef<Lots>({ sold, viewer });
  const lots = useCallback(() => lotsRef.current, []);
  const { open: openOffer, sale } = useOffer({ sold, viewer }, denials, hold);
  const { offer, onClose: closeOffer } = sale;
  const sceneRef = useRef<Walk | null>(null);
  const { visit, goOn } = useVisit({ gone });
  const { here, ...timed } = useSceneReads(sceneRef);
  // Thrown while rendering, so the route's error boundary shows it.
  if (failure !== null) throw failure;

<<<<<<< HEAD
=======
  const closeAccount = () => {
    hold(false);
    setAccountOpen(false);
  };

>>>>>>> origin/main
  useEffect(() => {
    putAwayRef.current = () => {
      closeOffer();
      closeAccount();
      closeInventory();
      sheetShown.onClose();
    };
  });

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
            ...sheetHooks,
            openInventory,
            carry,
            setFree,
            open: openOffer,
            signIn: openAccount,
            jot,
            offering: isHeld,
            setDying,
            rise: goOn,
          },
        );
        sceneRef.current = begun;
        await lift(begun);
      })
      .catch(setFailure);
    return () => {
      live = false;
      sceneRef.current?.dispose();
      sceneRef.current = null;
      setFloor(null);
      cover();
    };
  }, [
    offerCopy,
    lots,
    visit,
    goOn,
    openOffer,
    openInventory,
    carry,
    openAccount,
    jot,
    isHeld,
    setDying,
    cover,
    lift,
    boxHooks,
    sheetHooks,
  ]);

  if (lost) return <p className={classes['notice']}>{nowhere}</p>;
  if (missing) return <p className={classes['notice']}>{unsupported}</p>;
  /** Whether the hands are the player's to use, with nothing over the walk. */
  const isPlaying = free && !paused && !inventoryOpen;
  /** Whether the player is at an arcade machine, which no map then covers. */
  const isSeated = way === 'leave';
  const boxes = inventory.held?.matchboxes ?? [];
  const hints = hintsWorded(touch, hintsCopy);
  /** Whether what was paid is told over the walk: seen, indoors and with no menu on it. */
  const isRead = floor !== null && !paused;
  const drawn = (
    <canvas
      ref={canvasRef}
      className={classes['cube']}
      aria-label={label}
      tabIndex={0}
    />
  );
  const veil = <Veil {...{ veiled }} copy={veilCopy} />;
  // Nothing stands between a player and their death, or over what is yet to be drawn.
  if (isVeiled) {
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
<<<<<<< HEAD
      {floor !== null && (
        <p className={classes['floor']} aria-live="polite">
          {fillSlots(floorLine, { floor })}
        </p>
      )}
      {touch && free && !paused && (
        <CornerButtons
          buttons={[
            { label: tapped.menu, onPress: onMenu },
            { label: inventoryCopy.title, onPress: openOwnInventory },
          ]}
        />
      )}
      <FrameRate {...{ passTimes, timing }} />
      <ToldLine
        {...{ gift }}
        isHome={visit.start?.ashore === null}
        copy={toldCopy}
        onThanked={world.thanked}
      />
      {isRead && <SpentLine {...pick(offerCopy, 'cubles')} told={toldCopy} />}
      {!isSeated && (
=======
      {/* What is told over the walk gives way to the sheet, which is seen over it too. */}
      <div
        className={cx(classes['over'], sheetOut !== null && classes['hush'])}
      >
        {floor !== null && (
          <p className={classes['floor']} aria-live="polite">
            {fillSlots(floorLine, { floor })}
          </p>
        )}
        {touch && free && !paused && (
          <CornerButtons
            copy={{
              ...pick(tapped, 'menu'),
              inventory: inventoryCopy.title,
            }}
            {...{ onMenu }}
            onInventory={openOwnInventory}
          />
        )}
        <FrameRate {...timed} />
        <ToldLine
          {...{ gift }}
          isHome={visit.start?.ashore === null}
          copy={toldCopy}
          onThanked={world.thanked}
        />
        {isRead && <SpentLine {...pick(offerCopy, 'cubles')} told={toldCopy} />}
>>>>>>> origin/main
        <Atlas {...{ here, lots, touch }} copy={hints.atlas} onWhole={lower}>
          {isPlaying && (
            <MatchCount {...{ boxes, out }} copy={inventoryCopy.matchbox} />
          )}
<<<<<<< HEAD
          {touch && isPlaying && out !== null && (
            <HandButtons
=======
          {touch && isPlaying && (
            <HandButtons
              hasBox={out !== null}
              {...{ hasSheet }}
>>>>>>> origin/main
              copy={tapped.hands}
              onPress={(what) => {
                sceneRef.current?.press(what);
              }}
<<<<<<< HEAD
            />
          )}
        </Atlas>
      )}
      {isSeated && touch && (
        <ArcadeTouch copy={tapped.arcade} sitting={sceneRef} />
      )}
      <Hint
        prompt={offer === null && !inventoryOpen ? matches : null}
        isTaxRead={isRead && offer === null && !inventoryOpen}
        onBack={goOn}
        {...{ pill, isHandsUp, isSeated }}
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
      {touch && !toldControls && free && (
        <TouchControls
          copy={controls}
          onShown={() => {
            setToldControls(true);
          }}
        />
      )}
=======
              onJot={(sheet) => {
                jot(null, sheet);
              }}
            />
          )}
        </Atlas>
        <Hint
          prompt={offer === null && !inventoryOpen ? matches : null}
          isTaxRead={isRead && offer === null && !inventoryOpen}
          onBack={goOn}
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
          {offer === null
            ? pressHint(hints, { inReach, atDoor: door, way })
            : ''}
        </Hint>
        <MatchboxRow {...{ boxes, presses, out }} />
        {touch && !toldControls && free && (
          <TouchControls
            copy={controls}
            onShown={() => {
              setToldControls(true);
            }}
          />
        )}
      </div>
>>>>>>> origin/main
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
        onJot={(sheet) => {
          closeInventory();
          jot(null, sheet);
        }}
      />
      <SheetInHand
        out={sheetOut}
        {...sheetShown}
        {...{ denials }}
        copy={jotterCopy}
        {...pick(offerCopy, 'cubles')}
        onPin={() => {
          sceneRef.current?.pin();
        }}
      />
      <AccountDialog
        opened={!paused && (accountOpen || held.step.at !== 'idle')}
        account={held}
        owned={told}
        copy={accountCopy}
        onLoggedOut={backToMenu}
        {...pick(offerCopy, 'cubles')}
        onClose={closeAccount}
      />
    </>
  );
}
