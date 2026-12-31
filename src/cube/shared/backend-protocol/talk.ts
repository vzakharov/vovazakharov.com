import { z } from 'zod';

/** What speech is told in: every time in it is counted in frames of 10 ms. */
export const TALK = {
  /** Frames in a second. */
  frames: 100,
  /** How many signs there are to write it with. */
  signs: 17,
  /** How many steps over or under the middle of a voice a sign may sit. */
  highs: 4,
  /** How many ways of being loud a sign has. */
  louds: 3,
  /** The longest one press of the key may go on, in frames: an hour. */
  longest: 360_000,
} as const;

/** The most signs one message carries. */
export const MOST_SIGNS = 24;

/** A moment of a press, in frames since the key went down. */
const momentSchema = z.object({
  at: z.number().int().min(0).max(TALK.longest),
});

/** One sign as it is written: which one, and how high and how loud it sits. It lasts until the next one begins. */
const writtenSchema = momentSchema.extend({
  sign: z.number().int().min(0).lt(TALK.signs),
  high: z.number().int().min(-TALK.highs).max(TALK.highs),
  loud: z.number().int().min(0).lt(TALK.louds),
});

export type Written = z.infer<typeof writtenSchema>;

/** How many characters of base64url tell what a mouth does in one frame: nine numbers of a byte each. */
export const FRAME_CHARACTERS = 12;

/** The most frames one message sounds. */
export const MOST_FRAMES = 60;

/** What a mouth does from the frame `at` on, frame after frame. */
const soundedSchema = momentSchema.extend({
  mouth: z
    .string()
    .regex(new RegExp(String.raw`^(?:[\w-]{${FRAME_CHARACTERS}})+$`))
    .max(MOST_FRAMES * FRAME_CHARACTERS),
});

export type Sounded = z.infer<typeof soundedSchema>;

/** How many frames `sounded` tells of. */
export const framesOf = ({ mouth }: Sounded): number =>
  mouth.length / FRAME_CHARACTERS;

const signedSchema = z.object({
  talk: z.literal('signs'),
  signs: z.array(writtenSchema).max(MOST_SIGNS),
  sound: soundedSchema.optional(),
});

const hushedSchema = momentSchema.extend({ talk: z.literal('hush') });

/**
 * What a page says of its player's talk: the `signs` of it, in order, as each
 * is told from the last, with the `sound` of it while somebody hears them, and
 * the `hush` when the key is let go.
 */
export const talkingSchema = z.discriminatedUnion('talk', [
  signedSchema,
  hushedSchema,
]);

export type Talking = z.infer<typeof talkingSchema>;

/** The presence id of whoever talks. */
const talkerSchema = z.object({ id: z.string() });

/**
 * What a page is told of somebody else's, the `sound` only where it hears them.
 * Whoever signs out with the key down is hushed by the world; the talk of a
 * body that goes ends with the body.
 */
export const talkedSchema = z.discriminatedUnion('talk', [
  signedSchema.extend(talkerSchema.shape),
  hushedSchema.extend(talkerSchema.shape),
]);

export type Talked = z.infer<typeof talkedSchema>;

const isSigned = (said: Talking): said is z.infer<typeof signedSchema> =>
  said.talk === 'signs';

/** `said` as it is told to whoever hears none of it; null where that is nothing. */
export function unsounded<Said extends Talking>(said: Said): Said | null {
  if (!isSigned(said)) return said;
  if (said.signs.length === 0) return null;
  const alone = { ...said };
  delete alone.sound;
  return alone;
}

/** The most voices a page hears at once. */
export const MOST_HEARD = 64;

/** Whom a page hears from now on, and nobody else: bodies by their presence ids. */
export const hearingSchema = z.object({
  hears: z.array(z.string().min(1).max(64)).max(MOST_HEARD),
});

export type Hearing = z.infer<typeof hearingSchema>;

/** What a page is told as it changes: whether anybody hears what its player says. It is never told who. */
export const audienceSchema = z.object({ isHeard: z.boolean() });

export type Audience = z.infer<typeof audienceSchema>;
