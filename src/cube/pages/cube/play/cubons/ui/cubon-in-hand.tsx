import { type ReactNode, useMemo } from 'react';

import type { WithOnClose } from '@/kernel/shared/typings';

import type { Cubon } from '@/cube/shared/backend-protocol';
import { pensOf } from '@/cube/features/cubons';

import { useAsked } from '../../../sale';
import { HeldPaper, PaperButton } from '../../held-paper';
import { PenIcon } from '../../pens';
import { type InScene, SheetPicture } from '../../sheets';
import { cubonFace, cubonPaper } from '../lib/cubon-face';
import classes from './cubon-in-hand.module.scss';
import type { CubonWorded } from './cubon-line';
import { useShare } from './use-share';

export type WithCubon = { cubon: Cubon };

/** The cubon in the hands, and what comes of it. */
export type CubonHeld = WithCubon &
  WithOnClose & {
    /** Hears that the player has a sheet of paper for it. */
    onRedeemed: (cubon: Cubon) => void;
  };

/**
 * A cubon in the player's hands, over the walk, with the pens it brings: to be
 * redeemed, or shared, which leaves it theirs until somebody takes it.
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
  const drawing = cubonFace(id);
  const { ask, asking, refusal } = useAsked(denials);
  const { sharing, share } = useShare(cubon);

  const said = ((): ReactNode => {
    if (refusal !== null) return refusal;
    if (sharing.at === 'refused') return denials[sharing.why];
    if (sharing.at === 'copied') return copy.copied;
    if (sharing.at !== 'shown') return copy.good;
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
      printed={drawing}
      label={copy.title}
      paper={
        how === 'flat' && (
          <SheetPicture
            {...{ sheet, drawing }}
            className={classes['face'] ?? ''}
          />
        )
      }
      tools={null}
      more={
        <div className={classes['choices']}>
          <PaperButton
            isMain
            disabled={asking}
            onClick={() => {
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
            onClick={share}
          >
            {copy.share}
          </PaperButton>
        </div>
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
