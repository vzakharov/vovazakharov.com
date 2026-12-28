/** End-to-end tests for `pnpm check:masd`'s checks on sub-slices. */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { run, type Tree } from './masd-check.test-kit.ts';

// A card entity cut into `face` and `back`; both pages take `face`, documents
// `back` as well.
const CARD = 'src/blog/entities/card';
const CARDS: Tree = {
  [`${CARD}/index.ts`]:
    "export { face } from './face';\nexport { back } from './back';",
  [`${CARD}/back/index.ts`]: "export { back } from './ui/back';",
  [`${CARD}/back/ui/back.ts`]: "export { edge as back } from './edge';",
  [`${CARD}/back/ui/edge.ts`]: 'export const edge = 1;',
  [`${CARD}/face/index.ts`]: "export { face } from './ui/face';",
  [`${CARD}/face/ui/face.ts`]: "export { lens as face } from './lens';",
  [`${CARD}/face/ui/lens.ts`]: 'export const lens = 1;',
  'src/site/pages/home/ui.ts':
    "import { face } from '@/blog/entities/card';\nexport const home = face;",
  'src/blog/pages/documents/ui.ts':
    "import { back, face } from '@/blog/entities/card';\nexport const documents = [back, face];",
};

const PROMOTE_FACE = `src/site/pages/home takes from ${CARD} only its sub-slice "face"`;

// The card with a third sub-slice, `bits`, that only `back` imports; both
// pages take the whole card, so no consumer is flagged.
const BITS: Tree = {
  ...CARDS,
  'src/site/pages/home/ui.ts':
    "import { back, face } from '@/blog/entities/card';\nexport const home = [back, face];",
  [`${CARD}/back/ui/back.ts`]:
    "import { bit } from '../../bits';\nexport { edge as back } from './edge';\nexport const b = bit;",
  [`${CARD}/back/ui/edge.ts`]:
    "import { bit } from '../../bits';\nexport const edge = bit;",
  [`${CARD}/bits/index.ts`]: 'export const bit = 1;',
};

// `CARDS` with nothing to report: `face` imports `back`, so whoever takes
// `face` needs the whole card.
const WHOLE_CARD: Tree = {
  ...CARDS,
  [`${CARD}/face/ui/lens.ts`]:
    "import { back } from '../../back';\nexport const lens = back;",
};

describe('masd-check on sub-slices', () => {
  it('flags a segment named inside a segment', () => {
    const { status, stderr } = run({
      'src/blog/pages/documents/ui/model/x.ts': 'export {};',
    });
    assert.equal(status, 1);
    assert.equal(
      stderr,
      'src/blog/pages/documents/ui/model: "model" names a segment, inside segment "ui"; a folder in a segment takes a name of its own\n',
    );
  });

  it('flags a consumer taking only one sub-slice', () => {
    const { status, stderr } = run(CARDS);
    assert.equal(status, 1);
    assert.equal(stderr.split('\n').length, 2);
    assert.ok(stderr.startsWith(PROMOTE_FACE), stderr);
    assert.match(
      stderr,
      /on "widgets" or "features" or "entities" or "shared" — whichever names what it is/,
    );
  });

  it('lists only the layers below what imports the sub-slice', () => {
    const { stderr } = run({
      ...CARDS,
      'src/site/widgets/shelf/ui.ts':
        "import { face } from '@/blog/entities/card';\nexport const shelf = face;",
    });
    assert.match(
      stderr,
      /src\/site\/widgets\/shelf takes [^\n]* on "features" or "entities" or "shared" —/,
    );
  });

  it('spares a sub-slice a sibling imports, with no slices below them to join', () => {
    const { status, stderr } = run({
      ...CARDS,
      [`${CARD}/back/ui/back.ts`]:
        "import { face } from '../../face';\nexport { edge as back } from './edge';\nexport const faced = face;",
    });
    assert.deepEqual({ status, stderr }, { status: 0, stderr: '' });
  });

  it('spares a sub-slice of a sub-slice with siblings above and below it', () => {
    // Beside `back`, `mid` and `back` would import each other.
    const { stderr } = run({
      ...CARDS,
      [`${CARD}/trim/index.ts`]: "export { mid } from '../back';",
      [`${CARD}/back/index.ts`]:
        "export { back } from './top';\nexport { mid } from './mid';",
      [`${CARD}/back/top/index.ts`]: "export { mid as back } from '../mid';",
      [`${CARD}/back/mid/index.ts`]: "export { low as mid } from '../low';",
      [`${CARD}/back/low/index.ts`]: 'export const low = 1;',
    });
    assert.doesNotMatch(stderr, /trim takes from/);
  });

  it('flags a sibling sub-slice taking only one sub-slice of another', () => {
    // `face` is cut into `look` and `glint`; the card's sibling `shine` takes
    // only `glint` through `face`'s barrel, so `glint` belongs beside `face`.
    const { stderr } = run({
      ...Object.fromEntries(
        Object.entries(CARDS).filter(
          ([file]) => !file.startsWith(`${CARD}/face/`),
        ),
      ),
      'src/site/pages/home/ui.ts':
        "import { back, face, shine } from '@/blog/entities/card';\nexport const home = [back, face, shine];",
      [`${CARD}/index.ts`]:
        "export { face } from './face';\nexport { shine } from './shine';\nexport { back } from './back';",
      [`${CARD}/face/index.ts`]:
        "export { glint } from './glint';\nexport { face } from './look';",
      [`${CARD}/face/look/index.ts`]: "export { face } from './ui/face';",
      [`${CARD}/face/look/ui/face.ts`]:
        "export { lens as face } from './lens';",
      [`${CARD}/face/look/ui/lens.ts`]: 'export const lens = 1;',
      [`${CARD}/face/glint/index.ts`]: "export { glint } from './ui/glint';",
      [`${CARD}/face/glint/ui/glint.ts`]:
        "import { spark } from './spark';\nexport const glint = spark;",
      [`${CARD}/face/glint/ui/spark.ts`]: 'export const spark = 1;',
      [`${CARD}/shine/index.ts`]: "export { shine } from './ui/shine';",
      [`${CARD}/shine/ui/shine.ts`]:
        "import { glint } from '../../face';\nimport { ray } from './ray';\nexport const shine = [glint, ray];",
      [`${CARD}/shine/ui/ray.ts`]: 'export const ray = 1;',
    });
    const moveUp = `${CARD}/shine takes from ${CARD}/face only its sub-slice "glint": move it up into ${CARD}, beside "face", so both import it from there.`;
    assert.ok(
      stderr.split('\n').some((line) => line.startsWith(moveUp)),
      stderr,
    );
  });

  it('flags a sub-slice one sibling leans on throughout', () => {
    const { stderr } = run(BITS);
    assert.equal(
      stderr,
      `${CARD}/bits: This sub-slice neither raises the modularity of its parent's imports nor is imported by two of its siblings. Consider folding it into "${CARD}".\n`,
    );
  });

  it('spares a sub-slice two siblings share, modular or not', () => {
    const { status, stderr } = run({
      ...BITS,
      [`${CARD}/face/ui/lens.ts`]:
        "import { bit } from '../../bits';\nexport const lens = bit;",
    });
    assert.deepEqual({ status, stderr }, { status: 0, stderr: '' });
  });

  it('spares a consumer taking only the sub-slice that imports every sibling', () => {
    const { status, stderr } = run(WHOLE_CARD);
    assert.deepEqual({ status, stderr }, { status: 0, stderr: '' });
  });

  it('flags a segment or a module beside a sub-slice', () => {
    const { status, stderr } = run({
      ...CARDS,
      [`${CARD}/ui/rim.ts`]: 'export const rim = 1;',
      [`${CARD}/lib.ts`]: 'export const lib = 1;',
    });
    assert.equal(status, 1);
    assert.ok(
      stderr.startsWith(
        `${CARD}: "lib.ts", "ui" beside its sub-slices; a unit holding a sub-slice holds only sub-slices and barrels, so move the rest into a sub-slice named for its noun\n`,
      ),
      stderr,
    );
  });

  const WHOLE = `${CARD}/card.test.ts`;
  const KIT = `${CARD}/card.test-kit.ts`;
  const TAKES_KIT = "import { kit } from '../../card.test-kit';";

  it('spares a test at the root that is about the whole unit', () => {
    const { status, stderr } = run({
      ...WHOLE_CARD,
      [WHOLE]: "import { face } from '.';",
      [`${CARD}/parts.test.ts`]:
        "import { back } from './back';\nimport { face } from './face';",
    });
    assert.deepEqual({ status, stderr }, { status: 0, stderr: '' });
  });

  it('flags a kit at the root that the tests of two sub-slices share', () => {
    const { status, stderr } = run({
      ...WHOLE_CARD,
      [KIT]: 'export const kit = 1;',
      [`${CARD}/back/ui/back.test.ts`]: TAKES_KIT,
      [`${CARD}/face/ui/face.test.ts`]: TAKES_KIT,
    });
    assert.equal(status, 1);
    assert.equal(
      stderr,
      `${KIT}: a kit beside the sub-slices of "card"; move it into the one it is about, whose index.test-only.ts hands it to the other tests\n`,
    );
  });

  it('flags a test at the root that covers one sub-slice, or none', () => {
    const { status, stderr } = run({
      ...WHOLE_CARD,
      [WHOLE]: "import { face } from './face';",
      [`${CARD}/ui.test.ts`]: "import { ui } from '@/kernel/shared/ui';",
    });
    assert.equal(status, 1);
    assert.equal(
      stderr,
      `${WHOLE}: covers its sub-slice "face" alone; move it in there\n` +
        `${CARD}/ui.test.ts: covers nothing of "card"; move it beside what it covers\n`,
    );
  });

  it('flags a kit at the root that one sub-slice alone uses', () => {
    const { status, stderr } = run({
      ...WHOLE_CARD,
      [KIT]: 'export const kit = 1;',
      [`${CARD}/face/ui/face.test.ts`]: TAKES_KIT,
    });
    assert.equal(status, 1);
    assert.equal(
      stderr,
      `${KIT}: is used by its sub-slice "face" alone; move it in there\n`,
    );
  });

  it('flags sibling sub-slices importing one another in a cycle', () => {
    const { status, stderr } = run({
      ...CARDS,
      [`${CARD}/back/ui/edge.ts`]:
        "import { lens } from '../../face/ui/lens';\nexport const edge = lens;",
      [`${CARD}/face/ui/face.ts`]:
        "import { back } from '../../back';\nexport { lens as face } from './lens';\nexport const f = back;",
    });
    assert.equal(status, 1);
    assert.ok(
      stderr.startsWith(
        `${CARD}: its sub-slices "back", "face" import one another in a cycle; siblings import in one direction only, so move what they share into a sub-slice of its own or merge them\n`,
      ),
      stderr,
    );
  });
});
