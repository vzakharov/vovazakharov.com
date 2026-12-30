import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { stepsOf } from '@/arcade/entities/theme';

import { FAMILIES } from '../config/bands';
import { type Groove, GROOVES } from '../config/grooves';
import { beatsOf } from './beats';
import { metreOf, songsOf } from './song';

const NIGHTS = Array.from({ length: 40 }, (_, n) => String(7000 + 13 * n));

/** Three stays with a walk to each: one of a song, one of several, one too short for a whole one. */
const SLOTS = [
  { from: 0, to: 140 },
  { from: 140, to: 905.5 },
  { from: 905.5, to: 960 },
];

const nights = NIGHTS.map((number) => songsOf(SLOTS, number));

describe('songsOf', () => {
  it('fills a night end to end, a song beginning wherever a slot does', () => {
    for (const songs of nights) {
      assert.equal(songs[0]?.from, 0);
      assert.equal(songs.at(-1)?.to, 960);
      for (const [n, { from }] of songs.entries()) {
        if (n > 0) assert.ok(Math.abs(from - (songs[n - 1]?.to ?? 0)) < 1e-9);
      }
      for (const { from } of SLOTS) {
        assert.ok(songs.some((song) => Math.abs(song.from - from) < 1e-9));
      }
    }
  });

  it('ends each of them with a whole bar, its sections one after another', () => {
    for (const song of nights.flat()) {
      const steps = song.bars * stepsOf(metreOf(song));
      assert.ok(
        Math.abs(steps * song.stepLasts - (song.to - song.from)) < 1e-6,
      );
      let bar = 0;
      for (const { fromBar, bars } of song.sections) {
        assert.equal(fromBar, bar);
        assert.ok(bars > 0);
        bar += bars;
      }
      assert.equal(bar, song.bars);
    }
  });

  it('has nothing twice in a night, and no two nights alike', () => {
    for (const songs of nights) {
      const grooves = songs.map(({ groove }) => groove);
      assert.equal(new Set(grooves).size, grooves.length);
    }
    const programmes = nights.map((songs) =>
      songs.map(({ groove, harmony }) => `${groove} ${harmony}`).join(', '),
    );
    assert.equal(new Set(programmes).size, NIGHTS.length);
  });

  it('gives the bass and the chords of a groove somebody owns to nobody else', () => {
    for (const { groove, players } of nights.flat()) {
      const { home }: Groove = GROOVES[groove];
      if (home === undefined) continue;
      const { bass, comp } = FAMILIES[home];
      assert.ok(new Set<string>(bass).has(players.bass));
      assert.ok(new Set<string>(comp).has(players.comp));
    }
  });
});

describe('beatsOf', () => {
  it('tells a beat by its second, and a second by its beat', () => {
    for (const songs of nights) {
      const beats = beatsOf(songs);
      for (let second = -20; second < 990; second += 3.7) {
        const back = beats.of(beats.at(second));
        assert.ok(Math.abs(back - second) < 1e-6, `${String(second)} s`);
      }
      for (let beat = 0; beat < beats.at(960); beat += 1) {
        assert.ok(Math.abs(beats.at(beats.of(beat)) - beat) < 1e-6);
        assert.ok(beats.of(beat + 1) > beats.of(beat));
      }
    }
  });

  it('has a whole one at every bar of every song', () => {
    for (const songs of nights) {
      const beats = beatsOf(songs);
      for (const song of songs) {
        const bar = stepsOf(metreOf(song)) * song.stepLasts;
        for (let n = 0; n < song.bars; n += 1) {
          const at = beats.at(song.from + n * bar + 1e-7);
          assert.ok(Math.abs(at - Math.round(at)) < 1e-5);
        }
      }
    }
  });
});
