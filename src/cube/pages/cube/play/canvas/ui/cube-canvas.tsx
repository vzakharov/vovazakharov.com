'use client';

import { useEffect, useRef, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';
import { pick } from '@/kernel/shared/lib/collections';

import { Atlas } from '@/cube/features/atlas';
import {
  AccountDialog,
  type AccountWorded,
} from '@/cube/widgets/account-window';
import { useTold, world } from '@/cube/widgets/session';

import { ArcadeTouch } from '../../../arcade';
import type { COPY } from '../../../copy';
import { MAPPED } from '../../../map';
import { useMatchboxes } from '../../../matches';
import type { WithTold } from '../../../sale';
import {
  backToMenu,
  type Gone,
  PLAY_QUERY,
  startOfVisit,
  useVisit,
} from '../../../start';
import { useEcho } from '../../echo';
import { Inventory } from '../../inventory';
import { SheetInHand } from '../../jotter';
import { HungLines } from '../../lines';
import { MatchCount } from '../../matchboxes';
<<<<<<< HEAD
import { SaleOffer, useOffer } from '../../offer';
import { useInventory, type Walk } from '../../reach';
import { useSheet } from '../../sheets';
import { Talk } from '../../talk';
=======
import { SaleOffer } from '../../offer';
import { Hint } from '../../prompts';
import type { Walk } from '../../reach';
import { CubonInHand, CubonLine } from '../../ticket';
import { useVeil, Veil } from '../../veil';
>>>>>>> origin/main
import { walk } from '../../walk';
import { useHold, useWindows, type WithMenu } from '../../windows';
import { CornerButtons } from './corner-buttons';
import classes from './cube.module.scss';
import { FrameRate } from './frame-rate';
import { HandButtons } from './hand-buttons';
import { type HintsCopy, hintsWorded } from './hints-worded';
import { PressHints } from './press-hints';
import { TouchControls } from './touch-controls';
import { useTouchScreen } from './touch-screen';
import { useLots } from './use-lots';
import { useReach } from './use-reach';
import { useSceneReads } from './use-scene-reads';

/** Puts away nothing, before the first render has something to. */
const NOTHING_OPEN = (): void => undefined;

type CubeCanvasProps = AccountWorded &
  Gone &
  WithMenu &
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
    /** What is said over the dark before a walk is drawn. */
    veil: (typeof COPY)['veil'];
    /** What each part of a touch screen does, shown a while on one. */
    controls: (typeof COPY)['controls'];
    /** The words round the sheet of paper a player jots on. */
    jotter: (typeof COPY)['jotter'];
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
  const { offer: offerCopy, denials, tapped, cubon: cubonCopy } = hintsCopy;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  const [missing, setMissing] = useState(false);
  const [lost, setLost] = useState(false);
  // Set every frame, which renders anew only on a new floor, as in `useReach`.
  const [floor, setFloor] = useState<number | null>(null);
  const sceneRef = useRef<Walk | null>(null);
  const { reached, matches, hooks: reachHooks } = useReach(sceneRef);
  const { isHandsUp, out, presses, lower, hooks: boxHooks } = useMatchboxes();
  const touch = useTouchScreen();
  /** Whether a touch screen's controls have been shown their while. */
  const [toldControls, setToldControls] = useState(false);
  /** Whether the body answers the controls: awake, and no scene playing. */
  const [free, setFree] = useState(false);
  const putAwayRef = useRef(NOTHING_OPEN);
  const { veiled, isVeiled, isVeiledRef, setDying, cover, lift } =
    useVeil(putAwayRef);
  const holding = useHold({ paused, onMenu }, isVeiledRef);
  const { isHeld } = holding;
  const { visit, goOn } = useVisit({ gone });
  const windows = useWindows({
    ...holding,
    denials,
    goOn,
    isFree: free && !paused && !isVeiled,
    isIndoors: floor !== null,
  });
  const { paper, inventory, viewer, openOffer, sale, cubons } = windows;
  const {
    openAccount,
    accountDialog,
    isUncovered,
    isPaperOut,
    isBare,
    putAway,
  } = windows;
  const {
    hasSheet,
    out: sheetOut,
    shown: sheetShown,
    hooks: sheetHooks,
    jot,
  } = paper;
  const {
    held: carried,
    opened: inventoryOpen,
    openWith: openInventory,
    carry,
    open: openOwnInventory,
    close: closeInventory,
  } = inventory;
<<<<<<< HEAD
  const {
    held,
    opened: accountOpen,
    open: openAccount,
    close: closeAccount,
  } = useAccount(hold);
  useEcho();
  const viewer = held.identity?.id ?? null;
=======
>>>>>>> origin/main
  const told = useTold();
  const { altered, purse } = told;
  const lots = useLots(altered, viewer, sceneRef);
  const { offer, onClose: closeOffer } = sale;
  const { here, ...timed } = useSceneReads(sceneRef);
  // Thrown while rendering, so the route's error boundary shows it.
  if (failure !== null) throw failure;

  useEffect(() => {
    putAwayRef.current = putAway;
  });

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
            ...reachHooks,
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
    reachHooks,
    boxHooks,
    sheetHooks,
  ]);

  if (lost) return <p className={classes['notice']}>{nowhere}</p>;
  if (missing) return <p className={classes['notice']}>{unsupported}</p>;
  /** Whether the hands are the player's to use, with nothing over the walk. */
  const isPlaying = free && !paused && !inventoryOpen;
  /** Whether the player is at an arcade machine, which no map then covers. */
<<<<<<< HEAD
  const isSeated = reached.pressing.way === 'leave';
  const boxes = inventory.held?.matchboxes ?? [];
=======
  const isSeated = pressing.way === 'leave';
  const boxes = carried?.matchboxes ?? [];
>>>>>>> origin/main
  const hints = hintsWorded(touch, hintsCopy);
  /** Whether what was paid is told over the walk: seen, indoors and with no menu on it. */
  const isRead = floor !== null && !paused;
  // Whoever is offered a drawing for nothing is told no price of one.
  const prompt = isUncovered && !cubons.isOffered ? matches : null;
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
      {/* What is told over the walk gives way to paper in the hands, which is seen over it too. */}
      <div className={cx(classes['over'], isPaperOut && classes['hush'])}>
        {floor !== null && (
          <p className={classes['floor']} aria-live="polite">
            {fillSlots(floorLine, { floor })}
          </p>
        )}
        {touch && free && !paused && (
          <CornerButtons
            copy={{ ...pick(tapped, 'menu'), inventory: inventoryCopy.title }}
            {...{ onMenu }}
            onInventory={openOwnInventory}
          />
        )}
        <FrameRate {...timed} />
        <Talk
          {...{ floor, isHeld }}
          isSignedIn={viewer !== null}
          isFree={isPlaying}
          hasButton={touch && !isSeated}
          copy={hints.talk}
          onGuest={openAccount}
        />
        {isSeated ? (
          touch && <ArcadeTouch copy={tapped.arcade} sitting={sceneRef} />
        ) : (
          <Atlas
            {...{ here, lots, touch, ...MAPPED }}
            copy={hints.atlas}
            onWhole={lower}
          >
            {isPlaying && (
              <MatchCount {...{ boxes, out }} copy={inventoryCopy.matchbox} />
            )}
            {touch && isPlaying && (
              <HandButtons
                hasBox={out !== null}
                {...{ hasSheet }}
                copy={tapped.hands}
                onPress={(what) => {
                  sceneRef.current?.press(what);
                }}
                onJot={(sheet) => {
                  jot(null, sheet);
                }}
              />
            )}
          </Atlas>
        )}
        <HungLines
          {...{ prompt, isRead }}
          isTaxRead={isRead && isUncovered}
          onBack={goOn}
          isHome={visit.start?.ashore === null}
          copy={hints.matches}
          {...pick(offerCopy, 'cubles', 'andTax')}
          told={toldCopy}
          {...{ boxes, presses, out }}
<<<<<<< HEAD
        />
        <PressHints
          {...reached}
=======
        >
          {isBare && !paused && cubons.line !== null && (
            <CubonLine {...cubons.line} {...{ denials }} copy={hints.cubon} />
          )}
        </HungLines>
        <Hint
>>>>>>> origin/main
          line={prompt?.line ?? null}
          {...{ isHandsUp, isSeated, hints, sceneRef, isHeld }}
          {...pick(offerCopy, 'cubles')}
          isOffered={offer !== null}
        />
        {touch && !toldControls && free && (
          <TouchControls
            copy={controls}
            onShown={() => {
              setToldControls(true);
            }}
          />
        )}
      </div>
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
        opened={inventoryOpen}
        held={carried}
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
        onCubon={(cubon) => {
          closeInventory();
          cubons.open(cubon);
        }}
      />
      <SheetInHand
        out={sheetOut}
        {...sheetShown}
        {...{ denials }}
        copy={jotterCopy}
        {...pick(offerCopy, 'cubles', 'andTax')}
        onPin={() => {
          sceneRef.current?.pin();
        }}
      />
      {cubons.held !== null && (
        <CubonInHand
          {...cubons.held}
          {...pick(sheetShown, 'how', 'lay')}
          {...{ denials }}
          copy={cubonCopy}
        />
      )}
      <AccountDialog
        {...accountDialog}
        opened={!paused && accountDialog.opened}
        owned={told}
        copy={accountCopy}
        onLoggedOut={backToMenu}
        {...pick(offerCopy, 'cubles')}
      />
    </>
  );
}
