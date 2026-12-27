'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { AUTHOR_URL } from '@/kernel/shared/config';
import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';
import { pick } from '@/kernel/shared/lib/collections';

import { signIn } from '@/cube/features/account';
import {
  AccountDialog,
  type AccountWorded,
  GoogleButton,
} from '@/cube/widgets/account-window';
import { useHeld, useTold } from '@/cube/widgets/session';

import type COPY from '../config/messages/en.json';
import { backToMenu } from '../lib/start';
import { onEscape } from './escape';
import { Sins } from './sins';
import classes from './start-menu.module.scss';
import { useOwnsRooms, type WithTrips, YourRooms } from './your-rooms';

const PRIVACY_PATH = '/legal/privacy';

/** The span of years the credit claims, `2026` or `2026–2028`. */
export type WithCopyrightYears = { copyrightYears: string };

type StartMenuProps = WithCopyrightYears &
  AccountWorded &
  WithTrips & {
    menu: (typeof COPY)['menu'];
    /** Leaves the menu for the walk: from its waking, or, `awake`, on from where the player left. */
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
  rooms,
  offer,
  denials,
  told: toldCopy,
  copyrightYears: years,
  onStart,
  onResume,
  onGone,
}: StartMenuProps) {
  const held = useHeld();
  const told = useTold();
  const { identity, step } = held;
  const [accountOpen, setAccountOpen] = useState(false);
  const [roomsOpen, setRoomsOpen] = useState(false);
  const ownsRooms = useOwnsRooms();
  const aboutRef = useRef<HTMLDialogElement>(null);

  // Over a walk, Escape goes back to it.
  useEffect(() => {
    return onResume === undefined ? undefined : onEscape(onResume);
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
          ownsRooms &&
          item(rooms.title, () => {
            setRoomsOpen(true);
          })}
        {identity !== null &&
          item(copy.account, () => {
            setAccountOpen(true);
          })}
      </nav>
      <Sins {...pick(account, 'sins')} />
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
        owned={told}
        onLoggedOut={backToMenu}
        {...pick(offer, 'cubles')}
        onClose={() => {
          setAccountOpen(false);
        }}
      />
      {roomsOpen && (
        <YourRooms
          {...{ rooms, offer, denials, onGone }}
          told={toldCopy}
          onClose={() => {
            setRoomsOpen(false);
          }}
        />
      )}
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
