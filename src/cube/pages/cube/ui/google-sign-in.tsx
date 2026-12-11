'use client';

import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';

import { GOOGLE_CLIENT_ID } from '@/cube/shared/backend-protocol';
import { takeCredential } from '@/cube/features/account';

const GSI_SCRIPT = 'https://accounts.google.com/gsi/client';

/** The part of Google Identity Services' `google.accounts.id` the cube calls. */
type GoogleId = {
  initialize: (config: object) => void;
  renderButton: (parent: HTMLElement, options: object) => void;
  disableAutoSelect: () => void;
};

/** What Google hands the sign-in callback. */
const SIGNED_IN = z.object({ credential: z.string().min(1) });

function isGoogleId(id: unknown): id is GoogleId {
  if (typeof id !== 'object' || id === null) return false;
  const calls = ['initialize', 'renderButton', 'disableAutoSelect'] as const;
  return calls.every((name) => typeof Reflect.get(id, name) === 'function');
}

/** `google.accounts.id` once Google's script has run, checked rather than trusted. */
function googleId(): GoogleId | null {
  const id: unknown = Reflect.get(
    Reflect.get(Reflect.get(globalThis, 'google') ?? {}, 'accounts') ?? {},
    'id',
  );
  return isGoogleId(id) ? id : null;
}

/** The listener a sign-in failure reaches: the button on screen. */
let failed: ((error: Error) => void) | null = null;

let loading: Promise<GoogleId> | null = null;

/** Google's script, loaded once a page and initialized for the cube's client. */
async function loadGoogle(): Promise<GoogleId> {
  loading ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GSI_SCRIPT;
    script.async = true;
    script.addEventListener('load', () => {
      const id = googleId();
      if (id === null) {
        reject(new Error('Google’s sign-in script ran without its API'));
        return;
      }
      id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response: unknown) => {
          try {
            takeCredential(SIGNED_IN.parse(response).credential);
          } catch (error) {
            failed?.(error instanceof Error ? error : new Error(String(error)));
          }
        },
      });
      resolve(id);
    });
    script.addEventListener('error', () => {
      loading = null;
      reject(new Error('Google’s sign-in could not load'));
    });
    document.head.append(script);
  });
  return loading;
}

/** Tells Google not to sign the player straight back in after they sign out. */
export function forgetGoogle(): void {
  googleId()?.disableAutoSelect();
}

/**
 * Google's own "Sign in with Google" button. A failure to load it, or a
 * sign-in Google refuses, shows as a line in its place.
 */
export function GoogleSignIn() {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    failed = (failure) => {
      if (live) setError(failure.message);
    };
    loadGoogle().then(
      (id) => {
        if (!live || ref.current === null) return;
        id.renderButton(ref.current, {
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          text: 'signin_with',
        });
      },
      (error_: unknown) => {
        if (live) setError(String(error_));
      },
    );
    return () => {
      live = false;
    };
  }, []);
  return (
    <>
      <div ref={ref} />
      {error !== null && <p role="alert">{error}</p>}
    </>
  );
}
