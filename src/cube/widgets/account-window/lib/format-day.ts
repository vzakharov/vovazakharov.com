const DAY = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'long' });

/** The day of `ms`, in milliseconds since the epoch, where the reader is: `January 3`. */
export const formatDay = (ms: number): string => DAY.format(ms);
