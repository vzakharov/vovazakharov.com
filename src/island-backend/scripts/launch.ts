#!/usr/bin/env tsx

import { launch } from './lib/flight.ts';

import { PublicError } from '@/rental/scripts/lib/runtime';

try {
  await launch(process.env);
} catch (error) {
  // Provider, SSH and schema errors can contain credentials and guest links.
  process.stderr.write(
    error instanceof PublicError ? error.message : 'Island operation failed',
  );
  process.exitCode = 1;
}
