import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  inlinePaper,
  plotNames,
  servedPaper,
  setsShot,
} from './paper-files.ts';

describe('inlinePaper', () => {
  const files: Readonly<Record<string, string>> = {
    'sections/4-results.tex': String.raw`Results. \rows{dead} \input{more}`,
    'more.tex': 'More.',
    'generated/dead.tex': 'A & B \\\\',
  };
  const parts = {
    references: 'The references.',
    read: (name: string) => {
      const text = files[name];

      if (text === undefined) throw new Error(`no ${name}`);

      return text;
    },
  };

  it('puts every file it pulls in where it is pulled in, nested ones too', () => {
    assert.equal(
      inlinePaper('\\input{sections/4-results}\n\\bibliography{refs}', parts),
      'Results. A & B \\\\ More.\nThe references.',
    );
  });

  it('passes over the definition of an including macro', () => {
    const preamble = String.raw`\newcommand{\plot}[1]{\input{plots/#1}}`;

    assert.equal(inlinePaper(preamble, parts), preamble);
  });
});

describe('servedPaper', () => {
  it('says where the paper is made, under its frontmatter', () => {
    const served = servedPaper(
      '% ---\n% date: x\n% ---\n\\documentclass{article}\n',
      'https://example.com/swarm',
    );

    assert.match(
      served,
      /^% ---\n% date: x\n% ---\n(?:% .*\n)+\\documentclass{article}\n$/,
    );
    assert.ok(served.includes('% https://example.com/swarm\n'));
  });
});

describe('plotNames', () => {
  it('names each plot once and skips the macro’s definition', () => {
    assert.deepEqual(
      plotNames(
        String.raw`\newcommand{\plot}[1]{\input{p/#1}} \plot{sweep} \plot{course} \plot{sweep}`,
      ),
      ['sweep', 'course'],
    );
  });
});

describe('setsShot', () => {
  const plot = String.raw`\includegraphics{shots/track.\scheme.png}`;

  it('finds a picture in either scheme by its name, and no other', () => {
    assert.ok(setsShot(plot, '/paper/shots/track.dark.png'));
    assert.ok(setsShot(plot, '/paper/shots/track.light.png'));
    assert.ok(!setsShot(plot, '/paper/shots/tracks.light.png'));
  });
});
