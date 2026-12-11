'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { AUTHOR_URL } from '@/kernel/shared/config';
import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';

import { signIn } from '@/cube/features/account';

import type COPY from '../config/messages/en.json';
import { AccountDialog, type AccountWorded } from './account-dialog';
import { GoogleButton } from './google-button';
import classes from './start-menu.module.scss';
import { useHeld } from './use-account';

const PRIVACY_PATH = '/legal/privacy';

/** The menu's windows, About and the account's, each holding focus while open. */
const WINDOWS = 'dialog, [role="dialog"]';

/** The span of years the credit claims, `2026` or `2026–2028`. */
export type WithCopyrightYears = { copyrightYears: string };

type StartMenuProps = WithCopyrightYears &
  AccountWorded & {
    menu: (typeof COPY)['menu'];
    offer: (typeof COPY)['offer'];
    /** Leaves the menu for the walk: from its waking, or, `awake`, past it. */
    onStart: (awake: boolean) => void;
    /** Given over a walk under way, whose one item goes back to it. */
    onResume?: () => void;
  };

/**
 * The page's first screen, its every word in the static HTML so that a page
 * with no WebGPU, and Google's check of the sign-in's home page, read it: the
 * About text included, in a `<dialog>` rendered closed rather than mounted on
 * opening. Over a walk, Escape brings it back, the walk showing through.
 */
export function StartMenu({
  menu: copy,
  account,
  offer: { cubles },
  copyrightYears: years,
  onStart,
  onResume,
}: StartMenuProps) {
  const held = useHeld();
  const { identity, step } = held;
  const [accountOpen, setAccountOpen] = useState(false);
  const aboutRef = useRef<HTMLDialogElement>(null);

  // Over a walk, Escape goes back to it, unless it is closing a window.
  useEffect(() => {
    if (onResume === undefined) return;
    const escape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.repeat) return;
      const { target } = event;
      if (target instanceof Element && target.closest(WINDOWS) !== null) return;
      onResume();
    };
    globalThis.addEventListener('keydown', escape);
    return () => {
      globalThis.removeEventListener('keydown', escape);
    };
  }, [onResume]);

  const item = (label: string, onClick: () => void) => (
    <button type="button" className={classes['item']} {...{ onClick }}>
      {label}
    </button>
  );
  return (
    <main
      className={cx(classes['menu'], onResume !== undefined && classes['over'])}
    >
      <h1 className={classes['title']}>{copy.title}</h1>
      <nav className={classes['items']}>
        {onResume === undefined ? (
          <>
            {identity !== null &&
              item(copy.continue, () => {
                onStart(true);
              })}
            {item(copy.play, () => {
              onStart(false);
            })}
          </>
        ) : (
          item(copy.continue, onResume)
        )}
        {identity !== null &&
          item(copy.account, () => {
            setAccountOpen(true);
          })}
      </nav>
      {identity === null && (
        <section className={classes['signIn']}>
          <p>{account.why}</p>
          <GoogleButton label={account.google} onClick={signIn} />
        </section>
      )}
      {/* The account item opens it; so does the sign-in button, whose steps
          go on here until closing the dialog drops them. */}
      <AccountDialog
        opened={accountOpen || step.at !== 'idle'}
        account={held}
        copy={account}
        {...{ cubles }}
        onClose={() => {
          setAccountOpen(false);
        }}
      />
      <button
        type="button"
        className={classes['quiet']}
        onClick={() => {
          aboutRef.current?.showModal();
        }}
      >
        {copy.about}
      </button>
      <dialog
        ref={aboutRef}
        className={classes['about']}
        aria-label={copy.about}
      >
        <div className={classes['aboutBody']}>
          <h2>{copy.about}</h2>
          {copy.aboutText.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <form method="dialog">
            <button type="submit" className={classes['item']}>
              {copy.close}
            </button>
          </form>
        </div>
      </dialog>
      <footer className={classes['foot']}>
        <Link href={PRIVACY_PATH}>{copy.privacy}</Link>
        <a href={AUTHOR_URL}>{fillSlots(copy.credit, { years })}</a>
      </footer>
    </main>
  );
}
