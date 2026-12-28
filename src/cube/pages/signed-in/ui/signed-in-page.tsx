'use client';

import { useEffect, useState } from 'react';

import { relayGoogle, storage } from '@/cube/features/account';

import COPY from '../config/messages/en.json';

/**
 * Where Google's sign-in window comes back to: it hands Google's answer to
 * the cube that opened it, and closes, or says that the cube waits no more.
 */
export function SignedInPage() {
  const [isUnheard, setIsUnheard] = useState(false);
  useEffect(() => {
    relayGoogle(storage(), () => {
      setIsUnheard(true);
    });
  }, []);
  return <p>{isUnheard ? COPY.unheard : COPY.closing}</p>;
}
