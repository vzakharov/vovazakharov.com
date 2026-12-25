import type { NextConfig } from 'next';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

import { siteNextConfig } from '../site-next-config';

const site = siteNextConfig('vova', import.meta.dirname);

// The commit this build is of, which /island's where-line prints and /cube's
// `cube.build()` returns, so a report names the build it came from. Read once
// per build; a build outside a git checkout fails here rather than printing a
// wrong commit.
const commit = execFileSync('git', ['rev-parse', '--short=8', 'HEAD'], {
  cwd: import.meta.dirname,
  encoding: 'utf8',
}).trim();

// The file `scripts/cube-ledger.sh bake` wrote, which /cube starts from. A
// build given none, as one on a developer's machine is, starts from the world
// as it was built; a file that cannot be read fails the build.
const { CUBE_LEDGER } = process.env;
const ledger =
  CUBE_LEDGER === undefined ? '[]' : readFileSync(CUBE_LEDGER, 'utf8');

export default {
  ...site,
  env: {
    ...site.env,
    NEXT_PUBLIC_COMMIT: commit,
    NEXT_PUBLIC_CUBE_LEDGER: ledger,
  },
} satisfies NextConfig;
