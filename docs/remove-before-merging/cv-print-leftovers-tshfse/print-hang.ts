import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { findChromium } from '@/kernel/scripts/lib/chromium';
import { withPrintOrigin } from '@/kernel/scripts/lib/print-origin';

// stress.ts <batches> <width> <limit-s> [extra chromium args, %ID% per print]
const [batches = '10', width = '4', limit = '20', ...extra] =
  process.argv.slice(2);
const dir = process.env['OUT_DIR'] ?? path.resolve('tmp/hang/out');
const chromium = findChromium();
const routes = ['/cv/dev/en', '/cv/dev/ru', '/cv/cto/en', '/cv/cto/ru'];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stress-'));
let hung = 0;
let prints = 0;
let slowest = 0;
const started = Date.now();

async function one(origin: string, route: string, id: string) {
  const out = path.join(tmp, `${id}.pdf`);
  const args = [
    '--headless',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--no-pdf-header-footer',
    ...(process.env['NO_VTB'] ? [] : ['--virtual-time-budget=20000']),
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost',
    ...extra.map((a) => a.replace('%ID%', path.join(tmp, id))),
    `--print-to-pdf=${out}`,
    `${origin}${route}`,
  ];
  const t = Date.now();

  await new Promise<void>((resolve) => {
    const child = execFile(
      chromium,
      args,
      { timeout: Number(limit) * 1000, maxBuffer: 64 << 20 },
      (error, _stdout, stderr) => {
        const ms = Date.now() - t;
        prints++;
        if (child.killed) {
          hung++;
          console.log(
            `HUNG ${id} ${route} pdf=${fs.existsSync(out)}\n${stderr.slice(-3000)}`,
          );
        } else {
          slowest = Math.max(slowest, ms);
          if (error || !fs.existsSync(out))
            console.log(`FAIL ${id}`, error?.code, stderr.slice(-800));
        }
        resolve();
      },
    );
  });
}

await withPrintOrigin({ serve: 'export', dir }, async (origin) => {
  for (let b = 0; b < Number(batches); b++) {
    // COLD: what each batch starts without — the page cache, fontconfig's cache.
    if (process.env['COLD']?.includes('page'))
      execFileSync('sudo', ['sh', '-c', 'sync; echo 3 > /proc/sys/vm/drop_caches']);
    if (process.env['COLD']?.includes('font'))
      execFileSync('sudo', ['sh', '-c', `rm -rf /var/cache/fontconfig/* ${os.homedir()}/.cache/fontconfig`]);
    await Promise.all(
      Array.from({ length: Number(width) }, (_, i) =>
        one(origin, routes[(b + i) % 4]!, `${b}-${i}`),
      ),
    );
  }
});
if (hung === 0) fs.rmSync(tmp, { recursive: true, force: true });
console.log(
  `RESULT width=${width} extra=[${extra}] prints=${prints} hung=${hung} ` +
    `slowest=${slowest}ms total=${Math.round((Date.now() - started) / 1000)}s tmp=${tmp}`,
);
