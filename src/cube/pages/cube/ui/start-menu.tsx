'use client';

import Link from 'next/link';
import { useRef } from 'react';

import { AUTHOR_URL } from '@/kernel/shared/config';
import { fillSlots } from '@/kernel/shared/i18n';

import type COPY from '../config/messages/en.json';
<<<<<<< HEAD
import type { AccountWorded } from './account-dialog';
import { GoogleSignIn } from './google-sign-in';
import classes from './start-menu.module.scss';
import { useHeld } from './use-account';
=======
import classes from './start-menu.module.scss';
>>>>>>> origin/main

const PRIVACY_PATH = '/legal/privacy';

/** The span of years the credit claims, `2026` or `2026–2028`. */
export type WithCopyrightYears = { copyrightYears: string };

<<<<<<< HEAD
type StartMenuProps = WithCopyrightYears &
  AccountWorded & {
    menu: (typeof COPY)['menu'];
    /** Leaves the menu for the walk: from its waking, or, `awake`, past it. */
    onStart: (awake: boolean) => void;
  };
=======
type StartMenuProps = WithCopyrightYears & {
  menu: (typeof COPY)['menu'];
  /** Leaves the menu for the walk. */
  onStart: () => void;
};
>>>>>>> origin/main

/**
 * The page's first screen, its every word in the static HTML so that a page
 * with no WebGPU, and Google's check of the sign-in's home page, read it: the
 * About text included, in a `<dialog>` rendered closed rather than mounted on
 * opening.
 */
export function StartMenu({
  menu: copy,
<<<<<<< HEAD
  account: { why },
  copyrightYears: years,
  onStart,
}: StartMenuProps) {
  const { identity } = useHeld();
=======
  copyrightYears: years,
  onStart,
}: StartMenuProps) {
>>>>>>> origin/main
  const aboutRef = useRef<HTMLDialogElement>(null);
  return (
    <main className={classes['menu']}>
      <h1 className={classes['title']}>{copy.title}</h1>
      <nav className={classes['items']}>
<<<<<<< HEAD
        {identity !== null && (
          <button
            type="button"
            className={classes['item']}
            onClick={() => {
              onStart(true);
            }}
          >
            {copy.continue}
          </button>
        )}
        <button
          type="button"
          className={classes['item']}
          onClick={() => {
            onStart(false);
          }}
        >
          {copy.play}
        </button>
      </nav>
      {identity === null && (
        <section className={classes['signIn']}>
          <p>{why}</p>
          <GoogleSignIn />
        </section>
      )}
=======
        <button type="button" className={classes['item']} onClick={onStart}>
          {copy.play}
        </button>
      </nav>
>>>>>>> origin/main
      <button
        type="button"
        className={classes['aboutOpen']}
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
