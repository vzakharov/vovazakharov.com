import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { pageHash } from './page-hash.ts';

const PAGE = `<!DOCTYPE html><html lang="en" class="font_a"><head>
<meta name="description" content="A page"/>
<link rel="stylesheet" href="/_next/static/chunks/a.css"/>
<link rel="icon" href="/icon.png"/>
<title>A page</title>
<script src="/_next/static/chunks/a.js"></script>
</head><body>
<style>.lede{background:url("/lede.png")}</style>
<p style="background-image:url(&quot;/inline.png&quot;)">Text</p>
<img src="./assets/photo.png" srcset="/small.png 1x, /large.png 2x"/>
<img src="https://elsewhere.example/off-site.png"/>
<svg><rect mask="url(/mask.svg#m)" fill="url(#gradient)"/></svg>
<a href="/docs/page.pdf">.pdf</a>
<script>self.__next_f.push([1,"chunk-a"])</script>
</body></html>`;

/** Every file the page above has in its export, each holding its own path. */
const FILES = [
  '_next/static/chunks/a.js',
  '_next/static/media/body.woff2',
  'docs/assets/photo.png',
  'docs/page.pdf',
  'icon.png',
  'imported.css',
  'inline.png',
  'large.png',
  'lede.png',
  'mask.svg',
  'small.png',
];

describe('pageHash', () => {
  let dir: string;

  function write(file: string, text: string): void {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  }

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'page-hash-'));
    write('docs/page.html', PAGE);
    write(
      '_next/static/chunks/a.css',
      '@import "/imported.css";@font-face{src:url(../media/body.woff2)format("woff2")}',
    );
    for (const file of FILES) write(file, file);
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  /** Whether the page's hash moves once `change` has been made to its export. */
  function moves(change: () => void): boolean {
    const before = pageHash(dir, '/docs/page');
    change();

    return pageHash(dir, '/docs/page') !== before;
  }

  const edited = (find: string, replacement: string) => () => {
    assert.ok(PAGE.includes(find));
    write('docs/page.html', PAGE.replace(find, replacement));
  };

  for (const file of [
    '_next/static/chunks/a.css',
    '_next/static/media/body.woff2',
    'docs/assets/photo.png',
    'imported.css',
    'inline.png',
    'large.png',
    'lede.png',
    'mask.svg',
    'small.png',
  ]) {
    it(`moves with ${file}, which the page draws`, () => {
      assert.ok(
        moves(() => {
          write(file, 'changed');
        }),
      );
    });
  }

  for (const file of [
    '_next/static/chunks/a.js',
    'docs/page.pdf',
    'icon.png',
  ]) {
    it(`stays put when ${file} changes, which the page does not draw`, () => {
      assert.ok(
        !moves(() => {
          write(file, 'changed');
        }),
      );
    });
  }

  it("moves with the page's text, title and font class", () => {
    assert.ok(moves(edited('>Text<', '>Other text<')));
    assert.ok(moves(edited('<title>A page', '<title>Another page')));
    assert.ok(moves(edited('font_a', 'font_b')));
  });

  it('stays put when only a script or a description changes', () => {
    assert.ok(!moves(edited('chunk-a', 'chunk-b')));
    assert.ok(!moves(edited('chunks/a.js', 'chunks/b.js')));
    assert.ok(!moves(edited('content="A page"', 'content="Another"')));
  });

  it('moves once a missing image is there', () => {
    fs.rmSync(path.join(dir, 'lede.png'));

    assert.ok(
      moves(() => {
        write('lede.png', 'lede.png');
      }),
    );
  });

  it('names a page the export does not hold', () => {
    assert.throws(() => pageHash(dir, '/docs/none'), /no page at \/docs\/none/);
  });
});
