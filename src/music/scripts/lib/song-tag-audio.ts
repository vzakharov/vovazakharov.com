/**
 * The `ffmpeg` half of a tag run: tagging a file and rewrapping a FLAC into
 * MP4, each checked to decode to the audio it started from, then staged.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { MUSIC_WORK_DIR, type MusicRepo, stageBlob } from './music-repo.ts';
import type { MasterFile, SongTagJob, TaggedCopy } from './song-tag-source.ts';
import { writeSongTags } from './song-tag-writer.ts';

/** The decoded audio's MD5, which tagging must leave as it was. */
function audioMd5(file: string): string {
  return execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', file, '-map', '0:a', '-f', 'md5', '-'],
    { encoding: 'utf8' },
  ).trim();
}

/** Tags one copy of a file's bytes and stages it under its names; the tagged bytes. */
function tagCopy(
  repo: MusicRepo,
  job: SongTagJob,
  extension: string,
  { names, tags }: TaggedCopy,
  source: Buffer,
): Buffer {
  const local = path.join(MUSIC_WORK_DIR, `${job.slug}.${extension}`);

  fs.writeFileSync(local, source);

  const before = audioMd5(local);

  writeSongTags(local, tags, job.coverPath);

  if (audioMd5(local) !== before) {
    throw new Error(`Tagging ${job.slug}'s ${extension} changed its audio`);
  }

  const tagged = fs.readFileSync(local);

  fs.rmSync(local);
  stageBlob(repo, tagged, names);

  return tagged;
}

/** Tags each copy of one file's bytes and stages it under its names; the tagged bytes, copy by copy. */
export function tagFile(
  repo: MusicRepo,
  job: SongTagJob,
  { extension, copies }: MasterFile,
  source: Buffer,
): Buffer[] {
  return copies.map((copy) => tagCopy(repo, job, extension, copy, source));
}

/** Stages a tagged FLAC's audio, copied into MP4, as the job's stream; the cover stays behind. */
export function stageStream(
  repo: MusicRepo,
  job: SongTagJob,
  stream: string,
  flac: Buffer,
): void {
  const local = path.join(MUSIC_WORK_DIR, `${job.slug}.stream`);
  const [source, target] = [`${local}.flac`, `${local}.mp4`];

  fs.writeFileSync(source, flac);
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    source,
    '-map',
    '0:a',
    '-c:a',
    'copy',
    '-movflags',
    '+faststart',
    target,
  ]);

  if (audioMd5(target) !== audioMd5(source)) {
    throw new Error(`Rewrapping ${job.slug}'s master changed its audio`);
  }

  stageBlob(repo, fs.readFileSync(target), [stream]);
  fs.rmSync(source);
  fs.rmSync(target);
}
