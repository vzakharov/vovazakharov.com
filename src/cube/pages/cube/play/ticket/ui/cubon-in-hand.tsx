import { type ReactNode, useMemo, useState } from 'react';

import type { WithOnClose } from '@/kernel/shared/typings';

import type { Cubon } from '@/cube/shared/backend-protocol';
import { pensOf } from '@/cube/features/cubons';

import { useAsked } from '../../../sale';
import { HeldPaper, PaperButton, PaperTick } from '../../held-paper';
import { PenIcon } from '../../pens';
import type { InScene } from '../../sheets';
import { cubonPaper, ticketOf } from '../lib/ticket';
import classes from './cubon-in-hand.module.scss';
import type { CubonWorded } from './cubon-line';
import { TicketPicture, type WithCubon } from './ticket-picture';
import { useShare } from './use-share';

/** The cubon in the hands, and what comes of it. */
export type CubonHeld = WithCubon &
  WithOnClose & {
    /** Hears that the player has a sheet of paper for it. */
    onRedeemed: (cubon: Cubon) => void;
  };

/**
 * A cubon in the player's hands, over the walk, with the pens it brings: to be
 * redeemed, or shared, which leaves it theirs until somebody takes it. A link
 * made may never be sent, so that it is shared is for the player to say, and
 * then it is redeemed no more until they take that back.
 */
export function CubonInHand({
  cubon,
  copy,
  denials,
  how,
  lay,
  onRedeemed,
  onClose,
}: InScene & CubonWorded & CubonHeld) {
  const { id } = cubon;
  const sheet = useMemo(() => cubonPaper(id), [id]);
  const { ask, asking, refusal, forget } = useAsked(denials);
  const { sharing, share, forget: forgetSharing } = useShare(cubon);
  /** What they have just ticked, shown until the world answers. */
  const [ticked, setTicked] = useState<boolean | null>(null);
  const isShared = (asking ? ticked : null) ?? cubon.isShared === true;

  const said = ((): ReactNode => {
    if (refusal !== null) return refusal;
    if (sharing.at === 'refused') return denials[sharing.why];
    if (sharing.at === 'copied') return copy.copied;
    if (sharing.at !== 'shown') return isShared ? copy.marked : copy.good;
    return (
      <>
        {copy.byHand}
        <input
          className={classes['link']}
          readOnly
          value={sharing.link}
          aria-label={copy.link}
          onFocus={({ target }) => {
            target.select();
          }}
        />
      </>
    );
  })();

  return (
    <HeldPaper
      {...{ sheet, how, lay, onClose }}
      isLeaving={false}
      printed={ticketOf(id)}
      label={copy.title}
      paper={
        how === 'flat' && (
          <TicketPicture {...{ cubon }} className={classes['face'] ?? ''} />
        )
      }
      tools={null}
      more={
        <>
          <div className={classes['choices']}>
            <PaperButton
              isMain
              disabled={asking || isShared}
              onClick={() => {
                setTicked(null);
                ask({ do: 'redeem', cubon: id }, () => {
                  onRedeemed(cubon);
                });
              }}
            >
              {copy.redeem}
            </PaperButton>
            <PaperButton
              isMain
              disabled={sharing.at === 'asking'}
              onClick={() => {
                forget();
                share();
              }}
            >
              {copy.share}
            </PaperButton>
          </div>
          <PaperTick
            label={copy.mark}
            isTicked={isShared}
            onTick={(isTicked) => {
              setTicked(isTicked);
              forgetSharing();
              ask({ do: 'mark', cubon: id, isShared: isTicked });
            }}
          />
        </>
      }
      way={<PaperButton onClick={onClose}>{copy.away}</PaperButton>}
    >
      <output className={classes['said']}>{said}</output>
      <ul className={classes['pens']} aria-label={copy.pens}>
        {pensOf(id).map((pen) => (
          <li key={pen.ink}>
            <PenIcon {...pen} />
          </li>
        ))}
      </ul>
    </HeldPaper>
  );
}
