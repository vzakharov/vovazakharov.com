import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  inlinePaper,
  plotNames,
  plotRender,
  uncommentFrontmatter,
} from './paper-source.ts';

describe('uncommentFrontmatter', () => {
  it('takes the comment signs off the opening block alone', () => {
    assert.equal(
      uncommentFrontmatter(
        '% ---\n% description: >-\n%   Two\n%   lines.\n% ---\n% a comment\n\\title{T}\n',
      ),
      '---\ndescription: >-\n  Two\n  lines.\n---\n% a comment\n\\title{T}\n',
    );
  });

  it('leaves a paper that opens on anything else as it is', () => {
    const source = '% a comment\n% ---\n% date: x\n% ---\n';

    assert.equal(uncommentFrontmatter(source), source);
  });
});

describe('inlinePaper', () => {
  const files: Readonly<Record<string, string>> = {
    'swarm/sections/results.tex': String.raw`Results. \rows{dead} \input{swarm/more}`,
    'swarm/more.tex': 'More.',
    'swarm/generated/dead.tex': 'A & B \\\\',
    'swarm/generated/swarm.bbl': 'The references.',
  };
  const read = (name: string) => {
    const text = files[name];

    if (text === undefined) throw new Error(`no ${name}`);

    return text;
  };

  it('puts every file it pulls in where it is pulled in, nested ones too', () => {
    assert.equal(
      inlinePaper(
        '\\input{swarm/sections/results}\n\\bibliography{swarm/refs}',
        'swarm',
        read,
      ),
      'Results. A & B \\\\ More.\nThe references.',
    );
  });

  it('fails on a file that is not there', () => {
    assert.throws(
      () => inlinePaper(String.raw`\input{swarm/gone}`, 'swarm', read),
      /no swarm\/gone\.tex/,
    );
  });

  it('passes over the definition of an including macro', () => {
    const preamble = String.raw`\newcommand{\plot}[1]{\input{swarm/plots/#1}}`;

    assert.equal(inlinePaper(preamble, 'swarm', read), preamble);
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

describe('plotRender', () => {
  it('sits with what else the paper generates', () => {
    assert.equal(
      plotRender('swarm', 'sweep', 'dark'),
      'swarm/generated/sweep.dark.svg',
    );
  });
});
