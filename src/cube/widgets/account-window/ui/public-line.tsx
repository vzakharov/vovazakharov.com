import Link from 'next/link';

import { fillSlots } from '@/kernel/shared/i18n';

import type { WithAccountCopy } from '../config/account-copy';
import classes from './public-line.module.scss';

export const PRIVACY_PATH = '/legal/privacy';

/** The anchor is a heading's of `privacy.md`: rewording that one breaks this link. */
const PUBLIC_PATH = `${PRIVACY_PATH}#what-you-do-in-the-cube-is-public`;

/**
 * That whatever a signed-in player does is public, said wherever one signs in.
 * The policy opens in a tab of its own: a walk or a game may be under way here.
 */
export const PublicLine = ({ copy }: WithAccountCopy) =>
  fillSlots(copy.public, {
    public: (
      <Link className={classes['link']} href={PUBLIC_PATH} target="_blank">
        {copy.publicLink}
      </Link>
    ),
  });
