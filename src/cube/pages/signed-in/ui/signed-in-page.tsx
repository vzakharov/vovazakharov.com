'use client';

import { useEffect } from 'react';

import { relayGoogle } from '@/cube/features/account';

import COPY from '../config/messages/en.json';

/**
 * Where Google's sign-in window comes back to: it hands Google's answer to
 * the cube that opened it, and closes.
 */
export function SignedInPage() {
  useEffect(relayGoogle, []);
  return <p>{COPY.closing}</p>;
}
