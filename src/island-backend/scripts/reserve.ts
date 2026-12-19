#!/usr/bin/env tsx

import { z } from 'zod';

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
const response = await fetch(`${origin}/reserve`, {
  method: 'POST',
  redirect: 'error',
  headers: { Origin: origin, Authorization: `Bearer ${key}` },
});
if (!response.ok)
  throw new Error(`Could not reserve a flight (${response.status}).`);
const { invite, deadline } = z
  .object({ invite: z.string().uuid(), deadline: z.number() })
  .parse(await response.json());
process.stdout.write(
  `Open and press Play before ${new Date(deadline).toISOString().slice(11, 19)} UTC\n${origin}/#wait-${invite}\n`,
);
