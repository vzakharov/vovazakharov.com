import { PIN_LICENCE } from '@/cube/shared/backend-protocol';
import { onErased, playerNow } from '@/cube/features/account';

import { openAgreement } from '../lib/agreement';

/** Whether this page's player gives away whatever they pin without being asked. */
export const agreement = openAgreement(
  PIN_LICENCE,
  () => localStorage,
  playerNow,
);

// The privacy page promises that deleting a player's data takes this too.
onErased(agreement.forget);
