'use client';

import type { CSSProperties } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';

import { cssHex } from '@/cube/shared/lib/colour';
import { stationDyes, stationLook } from '@/cube/entities/theme';
import type { Stop } from '@/cube/entities/world';

import { COPY as CUBE_COPY } from '../../../copy';
import { FootageMarks, RoomPicture, usePictures } from '../../../monitor';
import { StationSearch } from '../../search';
import { goToAnother, useStation } from '../../station';
import COPY from '../config/messages/en.json';
import classes from './metro-page.module.scss';
import { WallMap } from './wall-map';

/** What a station is done in, as the page's stylesheet takes it. */
function dyed({ seed }: Stop): CSSProperties {
  const [wall, dark, bright] = stationDyes(stationLook(seed));
  return Object.fromEntries(
    Object.entries({ wall, dark, bright }).map(([name, dye]) => [
      `--${name}`,
      cssHex(dye),
    ]),
  );
}

export type WithOrigin = {
  /** Where the cube is that the links lead into, the page's own where it is not given. */
  origin?: string;
};

/** One station, done in its own colours: its name, what the camera on its platform sees, and its map. */
export function StationThere({ origin }: Required<WithOrigin>) {
  const shown = useStation();
  const pictures = usePictures(CUBE_COPY.offer);
  const station = shown?.station ?? null;
  const name = station?.name ?? COPY.title;
  return (
    <main
      className={classes['page']}
      style={station === null ? {} : dyed(station)}
    >
      <header className={classes['band']}>
        <div className={classes['sign']}>
          <div>
            <h1 aria-live="polite">{name}</h1>
            <p>
              {fillSlots(COPY.intro, {
                cube: <a href={`${origin}/cube`}>{COPY.cube}</a>,
                ...pick(COPY, 'stations'),
              })}
            </p>
          </div>
          <div className={classes['ways']}>
            <StationSearch />
            <button type="button" onClick={goToAnother}>
              {COPY.another}
            </button>
            {shown !== null && <a href={origin + shown.href}>{COPY.go}</a>}
          </div>
        </div>
      </header>
      <div className={classes['wall']}>
        {pictures === 'none' ? (
          <p className={classes['unseen']}>{COPY.unsupported}</p>
        ) : (
          <div className={classes['monitor']}>
            {shown !== null && (
              <RoomPicture
                isLive
                label={COPY.footage.replace('{station}', name)}
                {...{ pictures }}
                {...pick(shown, 'take')}
              />
            )}
            <FootageMarks {...pick(COPY, 'rec')} />
          </div>
        )}
        <WallMap label={COPY.map.replace('{station}', name)} {...{ station }} />
      </div>
    </main>
  );
}
