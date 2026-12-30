import type { TitledBlock } from '@/kernel/shared/typings';

type TicketProps = TitledBlock & {
  /** Whether it is one to be proud of. */
  isGold: boolean;
  /** Takes whoever holds it to its game; null where there is none to go to. */
  onUse: (() => void) | null;
};

/** One ticket of a roll: a game's title, and in `children` what there is to say of it. */
export function Ticket({ title, isGold, onUse, children }: TicketProps) {
  return (
    <li>
      <button
        type="button"
        data-gold={isGold || undefined}
        disabled={onUse === null}
        onClick={() => onUse?.()}
      >
        <b>{title}</b>
        {children}
      </button>
    </li>
  );
}
