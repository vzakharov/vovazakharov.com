/** What holders of one kind, keys or fingers, hold of a panel between two looks at it. */
export type Grip<Holder> = {
  /** `holder` holds `bits` from now on, instead of whatever it held. */
  take: (holder: Holder, bits: number) => void;
  letGo: (holder: Holder) => void;
  dropAll: () => void;
  /** Whether `holder` is on the panel at all. */
  has: (holder: Holder) => boolean;
  /** All that is held, with what was let go before anybody had looked: a tap may be over before a slow frame comes to it. */
  look: () => number;
};

export function gripOf<Holder>(): Grip<Holder> {
  const holds = new Map<Holder, { bits: number; isSeen: boolean }>();
  let missed = 0;
  return {
    take: (holder, bits) => {
      if (holds.get(holder)?.bits !== bits) {
        holds.set(holder, { bits, isSeen: false });
      }
    },
    letGo: (holder) => {
      const hold = holds.get(holder);
      if (hold?.isSeen === false) missed |= hold.bits;
      holds.delete(holder);
    },
    dropAll: () => {
      holds.clear();
      missed = 0;
    },
    has: (holder) => holds.has(holder),
    look: () => {
      let held = missed;
      missed = 0;
      for (const hold of holds.values()) {
        held |= hold.bits;
        hold.isSeen = true;
      }
      return held;
    },
  };
}
