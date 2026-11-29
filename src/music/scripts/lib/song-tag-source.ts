/**
 * One song, resolved through the catalogue the way its pages resolve it, into
 * what `pnpm music:masters tag` writes: the cover, the repository it writes
 * into, and each of the song's files in every spelling a page saves it under,
 * tagged as that spelling reads.
 */

import path from 'node:path';

import { getAbsoluteUrl } from '@/kernel/shared/config';
import type { Locale } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';
import type { WithFileName } from '@/kernel/shared/typings';

import type { Slugged } from '@/blog/shared/content';

import {
  albumInfo,
  listSongPages,
  savedSpellings,
  songBilling,
  type SongDocument,
  songPath,
  songPicture,
  sungStanzas,
} from '@/music/shared/catalogue';
import {
  downloadExtensions,
  entryText,
  type MusicAlbum,
  playedName,
  type RepoLocation,
  songHome,
  songPlacements,
  type WithExtension,
} from '@/music/shared/catalogue/index.node-safe';

import { buildTags, type SongTags, type TagSource } from './song-tags.ts';

/** One spelling of a file: its tags, and every name a page saves it under spelled so. */
export type TaggedCopy = {
  names: [string, ...string[]];
  tags: SongTags;
};

/** One of the song's files, the master or its MP3 copy. */
export type MasterFile = WithExtension & {
  /** The copy under the song's own name first. */
  copies: [TaggedCopy, ...TaggedCopy[]];
};

export type SongTagJob = Slugged &
  WithFileName & {
    /** Where the song's files are written. */
    home: RepoLocation;
    /** On disk, the JPEG the song's page shows. */
    coverPath?: string;
    /** The master first, then the MP3 where it is the master's copy. */
    files: MasterFile[];
    /**
     * Where the master is a FLAC, the name its MP4 rewrap is published under.
     * One name: no page offers it for download.
     */
    stream?: string;
  };

/** Every name the file is saved under, the song's own first. */
export function fileNames({ copies }: MasterFile): string[] {
  return copies.flatMap(({ names }) => names);
}

/** The highest number any song holds on the release, a gap in the catalogue not lowering it. */
function releaseTotal(
  album: MusicAlbum,
  songs: readonly SongDocument[],
): number {
  return Math.max(
    ...songs.flatMap(({ frontmatter }) =>
      songPlacements(frontmatter)
        .filter((placement) => placement.album === album)
        .map(({ track }) => track),
    ),
  );
}

function releaseTags(
  album: MusicAlbum,
  track: number,
  songs: readonly SongDocument[],
  locale: Locale,
): NonNullable<TagSource['release']> {
  const { name, artist } = albumInfo(album, locale);

  return {
    title: name,
    artist: artist.name,
    track,
    total: releaseTotal(album, songs),
  };
}

function tagSource(
  document: SongDocument,
  songs: readonly SongDocument[],
  locale: Locale,
): TagSource {
  const { slug, frontmatter } = document;
  const { album, track, date, language, credits, explicit } = frontmatter;
  const [sung = 'instrumental'] = language;
  const stanzas = sungStanzas(document)?.map((stanza) =>
    stanza.map((entry) => entryText(entry)),
  );

  return {
    ...songBilling(document, locale),
    ...(album !== null &&
      track !== undefined && {
        release: releaseTags(album, track, songs, locale),
      }),
    date,
    sungLanguage: sung,
    ...(credits && { credits }),
    ...(stanzas && { stanzas }),
    ...(explicit && { explicit }),
    url: getAbsoluteUrl(songPath(slug)),
    locale,
  };
}

/** The file in each spelling a page saves it under, names that tag alike sharing one copy. */
function masterFile(
  document: SongDocument,
  songs: readonly SongDocument[],
  extension: string,
): MasterFile {
  const copies = new Map<string, TaggedCopy>();

  for (const { name, locale, script } of savedSpellings(document, extension)) {
    const tags = buildTags(tagSource(document, songs, locale), script);
    const key = JSON.stringify(tags);
    const copy = copies.get(key);

    if (copy === undefined) copies.set(key, { names: [name], tags });
    else copy.names.push(name);
  }

  const [own, ...rest] = copies.values();

  if (own === undefined) throw new Error(`${document.fileName} has no name`);

  return { extension, copies: [own, ...rest] };
}

/** Every song, under `publicDir` (the app's `public/`). */
export function songTagJobs(publicDir: string): SongTagJob[] {
  const songs = [...new Set(listSongPages().map(({ document }) => document))];

  return songs.map((document) => {
    const { frontmatter } = document;
    const picture = songPicture(document);

    return {
      ...pick(document, 'slug', 'fileName'),
      home: songHome(frontmatter),
      ...(picture !== undefined && {
        coverPath: path.join(publicDir, picture),
      }),
      files: downloadExtensions(frontmatter)
        .toReversed()
        .map((extension) => masterFile(document, songs, extension)),
      ...(!frontmatter.lossy && {
        stream: playedName(frontmatter, songBilling(document, 'en'), true),
      }),
    };
  });
}
