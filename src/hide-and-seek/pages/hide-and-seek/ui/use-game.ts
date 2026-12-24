import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';

import { pick } from '@/kernel/shared/lib/collections';

import type { Room } from '@/cube/entities/world';

import {
  homeOn,
  type Rules,
  type Start,
  type Take,
} from '@/hide-and-seek/widgets/round';

import { counted, NO_TALLIES } from '../lib/tallies';
import { type Game, gameOn, type Switches, type Told } from './game';

/** What a round begins with, all but its room and its chances. */
export type Settings = Rules & { startsOn: number };

/** Where the settings are: put away, beside the map, or over it. */
type Panel = 'shut' | 'beside' | 'over';

const SETTINGS: Settings = {
  startsOn: 20,
  pack: 5,
  matchbox: 5,
  isHiding: true,
  isApart: true,
  isOwned: true,
};

const SWITCHES: Switches = {
  showsAll: true,
  walks: false,
  looksAtMouse: true,
  isRunning: false,
};

/** The settings whose change makes what was counted before it tell of another game. */
const COUNTED_BY = ['pack', 'isApart'] as const;

/** The widest page the settings cover the map of. */
const NARROW = '(width <= 48em)';

/** How long the player may stand in wait, in milliseconds: a replay has to go through it all before it can show anything. */
const WAITS_MS = 120_000;

const startOf = (home: Room, settings: Settings): Start => ({
  home,
  rules: pick(settings, 'pack', 'matchbox', 'isHiding', 'isApart', 'isOwned'),
  seed: Math.floor(Math.random() * 2 ** 31),
  movesFrom: Date.now(),
});

const somewhere = ({ startsOn, isOwned }: Settings): Room =>
  homeOn(startsOn, isOwned, Math.random);

/** The game on the canvas of `mapRef`, and all the page has to say of it. */
export function useGame(mapRef: RefObject<HTMLCanvasElement | null>) {
  const gameRef = useRef<Game | null>(null);
  const homeRef = useRef<Room | null>(null);
  const [settings, setSettings] = useState(SETTINGS);
  const [switches, setSwitches] = useState(SWITCHES);
  const [told, setTold] = useState<Told | null>(null);
  const [tallies, setTallies] = useState(NO_TALLIES);
  const [isStarted, setIsStarted] = useState(false);
  const [panel, setPanel] = useState<Panel>('shut');

  const focus = (): void => {
    mapRef.current?.focus({ preventScroll: true });
  };
  /** Begins a round under `next`, in another room if it is to be `elsewhere`. */
  const begin = (next: Settings, elsewhere = false): void => {
    if (elsewhere || homeRef.current === null)
      homeRef.current = somewhere(next);
    gameRef.current?.begin(startOf(homeRef.current, next));
    gameRef.current?.pause(panel === 'over');
    if (isStarted) gameRef.current?.setOff();
  };
  const switchTo = (some: Partial<Switches>): void => {
    const next = { ...switches, ...some };
    setSwitches(next);
    gameRef.current?.switched(next);
  };
  const start = (): void => {
    setIsStarted(true);
    const laid = gameRef.current?.take()?.movesFrom ?? 0;
    const isStale = Date.now() - laid > WAITS_MS || told?.isCaught === true;
    if (!isStarted && isStale) begin(settings);
    gameRef.current?.setOff();
    gameRef.current?.pause(false);
    focus();
  };
  const again = (): void => {
    begin(settings);
    start();
  };

  const onTold = useEffectEvent((is: Told): void => {
    setTold(is);
    const { playing, isCaught, isGoing, inSight } = is;
    if (playing !== null || isCaught || !isGoing || !isStarted) return;
    const rule = settings.isHiding ? 'hides' : 'comes';
    setTallies((was) => counted(was, rule, inSight));
  });
  const onTakenOver = useEffectEvent((): void => {
    switchTo({ walks: false });
  });
  const onAgain = useEffectEvent((): void => {
    if (told?.playing !== null) return;
    if (!isStarted) start();
    else if (told.isCaught) again();
  });
  const onMap = useEffectEvent((canvas: HTMLCanvasElement): Game => {
    const made = gameOn(canvas, switches, { onTold, onTakenOver, onAgain });
    gameRef.current = made;
    begin(settings);
    return made;
  });
  useEffect(() => {
    const { current: canvas } = mapRef;
    const made = canvas === null ? null : onMap(canvas);
    return () => made?.dispose();
  }, [mapRef]);

  return {
    settings,
    switches,
    told,
    tallies,
    isStarted,
    panel,
    start,
    again,
    switchTo,
    strike: (): void => {
      gameRef.current?.strike();
      focus();
    },
    toggleRunning: (): void => {
      switchTo({ isRunning: !switches.isRunning });
      focus();
    },
    set: (some: Partial<Settings>): void => {
      const next = { ...settings, ...some };
      setSettings(next);
      if (COUNTED_BY.some((name) => name in some)) setTallies(NO_TALLIES);
      begin(next, 'startsOn' in some || 'isOwned' in some);
    },
    anotherRoom: (): void => {
      begin(settings, true);
    },
    togglePanel: (): void => {
      const isNarrow = globalThis.matchMedia(NARROW).matches;
      const opened = isNarrow ? 'over' : 'beside';
      const next = panel === 'shut' ? opened : 'shut';
      setPanel(next);
      const isCovering = [panel, next].includes('over');
      if (isCovering) gameRef.current?.pause(next === 'over');
      if (next === 'shut') focus();
    },
    take: (): Take | null => gameRef.current?.take() ?? null,
    watch: (take: Take): void => {
      if (panel === 'over') setPanel('shut');
      gameRef.current?.replay(take);
    },
    pause: (isPaused: boolean): void => {
      gameRef.current?.pause(isPaused);
    },
    goTo: (seconds: number): void => {
      gameRef.current?.pause(true);
      gameRef.current?.goTo(seconds);
    },
  };
}

export type WithPlayed = { played: ReturnType<typeof useGame> };
