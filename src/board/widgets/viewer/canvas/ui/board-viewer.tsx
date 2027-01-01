'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import { type Rect, union } from '@/board/shared/lib/camera';
import { PRINT } from '@/board/shared/lib/print-address';
import type { Item, LineItem, PlacedItem } from '@/board/entities/item';
import { freshIds, layered, matching, stepped } from '@/board/features/drawing';
import type { PictureSizes } from '@/board/features/pictures';

import { drawnLines } from '../lib/strokes.ts';
import { grown, overlaps, type View, WHOLE_BOARD } from '../lib/view.ts';
import { Backing } from './backing.tsx';
import classes from './board-viewer.module.scss';
import { DrawnCards } from './drawn-cards.tsx';
import { createGlass, type Glass } from './glass.ts';
import { Lines } from './lines.tsx';
import { MeasuredCards } from './measured-cards.tsx';
import { Toolbar } from './toolbar.tsx';

/** Room for what reaches past the items' rects, tape, tilted corners and bowed lines: `Backing` cuts off anything beyond it. */
const EDGE = 400;

/** Room around an item the camera goes to, in pixels. */
const FOCUS_MARGIN = 96;

const isPlaced = (item: Item): item is PlacedItem => item.kind !== 'line';
const isLine = (item: Item): item is LineItem => item.kind === 'line';

/**
 * A board to look at, over the whole screen. Close up, only what is around the
 * screen is in the page; pictures are no finer than they are seen, and the
 * camera moves one transform: it renders nothing until what is drawn has to
 * change.
 */
export function BoardViewer({
  items,
  address,
  pictures,
  faces,
}: Readonly<{
  /** Every item but the deleted ones. */
  items: readonly Item[];
  /** The page's own, which the board's files are served under. */
  address: string;
  pictures: PictureSizes;
  /** The classes carrying the board's fonts. */
  faces: string;
}>) {
  const stageRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const inkRef = useRef<SVGSVGElement>(null);
  const glassRef = useRef<Glass>(null);
  const nextFreshRef = useRef(0);
  const [rects, setRects] = useState<ReadonlyMap<string, Rect>>();
  const [view, setView] = useState<View>();
  const [search, setSearch] = useState({ query: '', match: 0 });
  const isPrinted = view === WHOLE_BOARD;

  const placed = useMemo(() => items.filter((item) => isPlaced(item)), [items]);
  const stacked = useMemo(() => layered(placed), [placed]);
  const lines = useMemo(
    () =>
      rects === undefined
        ? []
        : drawnLines(
            items.filter((item) => isLine(item)),
            rects,
          ),
    [items, rects],
  );
  const fresh = useMemo(() => freshIds(placed), [placed]);
  const found = useMemo(
    () => matching(placed, search.query),
    [placed, search.query],
  );

  const bounds = useMemo(() => rects && union([...rects.values()]), [rects]);

  const fit = useCallback((): void => {
    if (bounds !== undefined) glassRef.current?.show(bounds);
  }, [bounds]);

  useEffect(() => {
    if (
      rects === undefined ||
      stageRef.current === null ||
      lensRef.current === null
    )
      return;
    const isPrinting = location.hash === PRINT;
    const made = createGlass(stageRef.current, lensRef.current, (next) => {
      setView(isPrinting ? WHOLE_BOARD : next);
    });
    glassRef.current = made;
    fit();
    return () => {
      made.dispose();
      glassRef.current = null;
    };
  }, [rects, fit]);

  useEffect(() => {
    if (!isPrinted) return;
    const print = async (): Promise<void> => {
      if (worldRef.current === null || inkRef.current === null) return;
      const layers = [worldRef.current, inkRef.current];
      await Promise.allSettled(
        [...document.images].map(async (img) => img.decode()),
      );
      // Apart from the page's own script, since only `board pdf` prints one.
      const { layOutSheet } = await import('@/board/features/sheet');
      await layOutSheet(layers, (camera) => glassRef.current?.look(camera));
    };
    print().catch(reportError);
  }, [isPrinted]);

  const focus = (id: string | undefined): void => {
    const rect = id === undefined ? undefined : rects?.get(id);
    if (rect !== undefined) glassRef.current?.show(rect, FOCUS_MARGIN);
  };

  const match = Math.min(search.match, found.length - 1);

  return (
    <div className={cx(classes['board'], faces)}>
      <div
        ref={stageRef}
        className={cx(
          classes['stage'],
          isPrinted && classes['printed'],
          search.query.trim() !== '' && classes['finding'],
        )}
      >
        <div ref={lensRef} className={classes['lens']}>
          {rects === undefined && (
            <MeasuredCards
              items={stacked}
              {...{ address, pictures }}
              onRects={setRects}
            />
          )}
          {rects !== undefined && bounds !== undefined && view && (
            <Backing extent={grown(bounds, EDGE)}>
              <DrawnCards
                ref={worldRef}
                items={stacked}
                {...{ rects, view, address, pictures }}
                found={new Set(found)}
                current={found[match]}
              />
              <Lines
                ref={inkRef}
                lines={lines.filter((line) => overlaps(view.area, line.bounds))}
              />
            </Backing>
          )}
        </div>
      </div>
      <Toolbar
        fresh={fresh.length}
        finding={{ ...search, match, found: found.length }}
        onFit={fit}
        onZoom={(factor) => glassRef.current?.zoomBy(factor)}
        onFresh={() => {
          focus(fresh[nextFreshRef.current]);
          nextFreshRef.current = stepped(nextFreshRef.current, 1, fresh.length);
        }}
        onSearch={(query) => {
          setSearch({ query, match: 0 });
          focus(matching(placed, query)[0]);
        }}
        onStep={(delta) => {
          const next = stepped(match, delta, found.length);
          setSearch({ ...search, match: next });
          focus(found[next]);
        }}
      />
    </div>
  );
}
