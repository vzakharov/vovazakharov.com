import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import { buildTags, type TagSource } from './song-tags.ts';

const SNOW: TagSource = {
  title: { original: 'Снег идёт', latin: 'Sneg idyot' },
  artists: [{ original: 'Полуживые', latin: 'Poluzhivye' }],
  release: {
    title: { original: 'Бродяга', latin: 'Brodyaga' },
    artist: { original: 'Полуживые', latin: 'Poluzhivye' },
    track: 3,
    total: 11,
  },
  date: new Date('2023-12-01'),
  sungLanguage: 'ru',
  stanzas: [
    ['Снег идёт', 'И _Poekhali!_ поём'],
    [String.raw`Снег идёт\!`, 'x2'],
  ],
  url: 'https://vovazakharov.com/music/songs/snow-is-falling',
  locale: 'ru',
};

describe('buildTags', () => {
  it('names the Latin copy in Latin and keeps the words in the script they are sung in', () => {
    assert.deepEqual(buildTags(SNOW, 'latin'), {
      title: 'Sneg idyot',
      artist: 'Poluzhivye',
      album: 'Brodyaga',
      albumArtist: 'Poluzhivye',
      track: 3,
      trackTotal: 11,
      year: 2023,
      language: 'rus',
      lyricists: ['Vova Zakharov'],
      composers: ['Vova Zakharov'],
      lyrics: 'Снег идёт\nИ Poekhali! поём\n\nСнег идёт!\nx2',
      url: 'https://vovazakharov.com/music/songs/snow-is-falling',
    });
  });

  it('names the original copy as the locale’s page spells it, people included', () => {
    const tags = buildTags(
      {
        ...SNOW,
        credits: { music: [{ en: 'Anna Akhmatova', ru: 'Анна Ахматова' }] },
      },
      'original',
    );

    assert.deepEqual(pick(tags, 'title', 'artist', 'album', 'albumArtist'), {
      title: 'Снег идёт',
      artist: 'Полуживые',
      album: 'Бродяга',
      albumArtist: 'Полуживые',
    });
    assert.deepEqual(tags.lyricists, ['Вова Захаров']);
    assert.deepEqual(tags.composers, ['Анна Ахматова']);
  });

  it('bills features, credits people by their English names, and tags a single with no album', () => {
    const tags = buildTags(
      {
        ...pick(SNOW, 'title', 'date', 'url', 'locale'),
        artists: [
          { original: 'GENERATED' },
          { original: 'Полуживые', latin: 'Poluzhivye' },
        ],
        credits: {
          lyrics: [{ en: 'Anna Akhmatova', ru: 'Анна Ахматова' }],
        },
        sungLanguage: 'instrumental',
      },
      'latin',
    );

    assert.equal(tags.artist, 'GENERATED feat. Poluzhivye');
    assert.deepEqual(tags.lyricists, ['Anna Akhmatova']);
    assert.deepEqual(tags.composers, ['Vova Zakharov']);
    assert.equal(tags.language, 'zxx');
    assert.equal('album' in tags, false);
    assert.equal('lyrics' in tags, false);
  });

  it('opens an explicit song’s title with its mark in every spelling', () => {
    const explicit = { ...SNOW, explicit: true } as const;

    assert.equal(buildTags(explicit, 'latin').title, '🅴 Sneg idyot');
    assert.equal(buildTags(explicit, 'original').title, '🅴 Снег идёт');
  });

  it('refuses a language it has no code for', () => {
    assert.throws(
      () => buildTags({ ...SNOW, sungLanguage: 'xx' }, 'latin'),
      /ISO_639_2/,
    );
  });
});
