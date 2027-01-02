import { pick } from '@/kernel/shared/lib/collections';

import { type Asking, Question } from '@/cube/shared/ui';
import type { Unpushed } from '@/cube/features/push';

import type { COPY } from '../../../copy';
import type { WithDenials } from '../../../sale';

/** How asking the browser goes, and what has it asked. */
export type Notice = Asking & {
  isAsking: boolean;
  /** Why the browser is not to be pushed to after all; null while nothing says so. */
  why: Unpushed | null;
};

type PushCardProps = WithDenials & Notice & { copy: (typeof COPY)['notify'] };

/** Whether a player wants to be told, with the cube closed, once a drawing of theirs comes alive, which it does not let on. */
export const PushCard = ({
  copy,
  denials,
  isAsking,
  why,
  onAgree,
  onClose,
}: PushCardProps) => (
  <Question
    {...{ onAgree, onClose }}
    {...pick(copy, 'title', 'agree')}
    decline={why === null ? copy.decline : copy.close}
    isSettled={isAsking || why !== null}
  >
    <p aria-live="polite">
      {why === null ? copy.can : { ...denials, ...pick(copy, 'blocked') }[why]}
    </p>
  </Question>
);
