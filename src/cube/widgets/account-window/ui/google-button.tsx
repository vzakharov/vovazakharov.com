import type { Clickable, Labeled } from '@/kernel/shared/typings';

import classes from './google-button.module.scss';
import { GoogleMark } from './google-mark';

/**
 * The cube's own sign-in button, drawn to Google's branding rules: Google
 * hears nothing of the page until it is pressed. `onClick` opens Google's
 * window, so it runs within the click.
 */
export function GoogleButton({ label, onClick }: Labeled & Clickable) {
  return (
    <button type="button" className={classes['button']} {...{ onClick }}>
      <GoogleMark />
      {label}
    </button>
  );
}
