#!/usr/bin/env tsx

/**
 * Prints a guest link before any host has joined, so a guest can wait for the
 * GPU to start: `pnpm stream:reserve [https://<worker-origin>]`, the local demo
 * by default. A deployed Worker also needs its `HOST_KEY` in the environment.
 */

import { fetchParsed } from '@/kernel/shared/http';
import { errorClass } from '@/kernel/shared/lib/error-class';

import { reservedSchema } from '@/island-backend/entities/room';

const ReservationError = errorClass('ReservationError');

const demo = 'http://127.0.0.1:8787';
const origin = process.argv[2] ?? demo;
if (
  origin !== demo &&
  (!origin.startsWith('https://') || new URL(origin).origin !== origin)
)
  throw new Error('Provide the HTTPS Worker origin without a trailing slash.');
const key = origin === demo ? 'local' : process.env['HOST_KEY'];
if (key === undefined || key === '')
  throw new Error('Set HOST_KEY before reserving a flight.');
const { invite, deadline } = await fetchParsed(
  `${origin}/reserve`,
  reservedSchema,
  ReservationError,
  {
    method: 'POST',
    redirect: 'error',
    headers: { Origin: origin, Authorization: `Bearer ${key}` },
  },
);
process.stdout.write(
  `Open and press Play before ${new Date(deadline).toISOString().slice(11, 19)} UTC\n${origin}/#wait-${invite}\n`,
);
