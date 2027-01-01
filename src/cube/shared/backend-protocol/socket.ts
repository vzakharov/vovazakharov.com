import { z } from 'zod';

import { filmingSchema, movementSchema, presenceSchema } from './presence';
import { seatedSchema, seatingSchema } from './seat';
import {
  audienceSchema,
  hearingSchema,
  talkedSchema,
  talkingSchema,
} from './talk';
import { commandSchema, newsSchema } from './world';

/** What a page says over its socket, pings aside. */
export const saidSchema = z.union([
  commandSchema,
  movementSchema,
  filmingSchema,
  hearingSchema,
  seatingSchema,
  talkingSchema,
]);

export type Said = z.infer<typeof saidSchema>;

/** What a page is told of players' and beings' bodies. */
const shownSchema = z.union([
  seatedSchema,
  talkedSchema,
  audienceSchema,
  presenceSchema,
]);

export type Shown = z.infer<typeof shownSchema>;

/** All a page hears over its socket, pongs aside. */
export const heardSchema = z.union([newsSchema, shownSchema]);

export type Heard = z.infer<typeof heardSchema>;
