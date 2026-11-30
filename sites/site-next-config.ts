import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

import type { SiteId } from '@/kernel/shared/config';

/**
 * Every site's Next config. Pass the caller's own `import.meta.dirname`:
 * Turbopack has to be told the workspace root, the lockfile and `node_modules`
 * being two levels above a site.
 */
export function siteNextConfig(site: SiteId, siteDir: string): NextConfig {
  // Found by string rather than by import, and relative to the site directory —
  // which is where Turbopack resolves it from and where every build is entered.
  const withNextIntl = createNextIntlPlugin(
    '../../src/kernel/shared/i18n/request.ts',
  );

  // The commit this build is of, which a page names so a report says which
  // build it came from. Read once per build; a build outside a git checkout
  // fails here rather than naming a wrong commit.
  const commit = execFileSync('git', ['rev-parse', '--short=8', 'HEAD'], {
    cwd: siteDir,
    encoding: 'utf8',
  }).trim();

  return withNextIntl({
    output: 'export',
    basePath: '',
    images: {
      unoptimized: true,
    },
    // Which site this build is, pinned here so no invocation can forget it —
    // `src/kernel/shared/config` refuses to load without it.
    env: {
      NEXT_PUBLIC_SITE: site,
      NEXT_PUBLIC_COMMIT: commit,
    },
    // A site whose route groups each carry their own root layout has no layout
    // above them all for `not-found.tsx` to render in; `global-not-found.tsx`
    // renders its own document instead.
    experimental: {
      globalNotFound: true,
    },
    turbopack: {
      root: path.join(siteDir, '..', '..'),
    },
    // `next dev` otherwise writes an AGENTS.md into the site directory; the
    // repo's agents take their rules from CLAUDE.md.
    agentRules: false,
  });
}
