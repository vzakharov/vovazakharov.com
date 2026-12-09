import {
  isLocale,
  type Locale,
  LOCALES,
  type WithLocale,
} from '@/kernel/shared/i18n';
import type { Script } from '@/kernel/shared/lib/script-preference';
import type { Named } from '@/kernel/shared/typings';

import { songFileName, songFileNames } from './file-name.ts';
import { songUrl } from './song-files.ts';
import type { SongDocument } from './song-text.ts';
import { songBilling } from './songs.ts';

/** The locale whose page calls the song by its own name, the one it is sung in first. */
function ownLocale({ frontmatter }: SongDocument): Locale {
  const keepsName = (locale: Locale) =>
    typeof frontmatter[locale].title !== 'string';
  const sung = frontmatter.titleLanguage ?? frontmatter.language[0];

  return isLocale(sung) && keepsName(sung)
    ? sung
    : (LOCALES.find((locale) => keepsName(locale)) ?? 'en');
}

/** A name a page saves the song's file under, and the page and spelling that bill it so. */
type SavedName = WithLocale & Named & { script: Script };

/**
 * Every name a page saves the song's file under, each once, its own name in
 * its own locale's spelling first. A name two pages share is the first one's:
 * the own locale's, then `LOCALES`' order.
 */
export function savedSpellings(
  document: SongDocument,
  extension: string,
): [SavedName, ...SavedName[]] {
  const locale = ownLocale(document);
  const own: SavedName = {
    name: songFileName(songBilling(document, locale), 'original', extension),
    locale,
    script: 'original',
  };
  const pages = LOCALES.flatMap((page) => {
    const { original, latin } = songFileNames(
      songBilling(document, page),
      extension,
    );

    return [
      { name: original, locale: page, script: 'original' as const },
      ...(latin === undefined
        ? []
        : [{ name: latin, locale: page, script: 'latin' as const }]),
    ];
  });
  const spellings: [SavedName, ...SavedName[]] = [own];

  for (const spelling of pages) {
    if (!spellings.some(({ name }) => name === spelling.name)) {
      spellings.push(spelling);
    }
  }

  return spellings;
}

/** The song's MP3 under its own name, which the songs feeds enclose. */
export function mp3Url(document: SongDocument): string {
  const [own] = savedSpellings(document, 'mp3');

  return songUrl(document.frontmatter, own.name);
}
