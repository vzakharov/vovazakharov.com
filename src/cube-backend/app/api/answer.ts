import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';

import { errorFields, type Logger } from '@/backend/shared/log';

import {
  type Browser,
  browserSchema,
  claimOf,
  CUBON_PATH,
  DRAWING_PATH,
  drawingRoomOf,
  type erasureSchema,
  FORGET_PATH,
  forgetRequestSchema,
  GOOGLE_PATH,
  googleRequestSchema,
  LEDGER_PATH,
  type Refusal,
  type refusalSchema,
  RESET_PATH,
  SESSION_PATH,
  sessionRequestSchema,
  type sessionSchema,
  SHOWN_PATH,
  SIGNED_IN_PATH,
} from '@/cube/shared/backend-protocol';

import {
  grantIn,
  type Granting,
  type GrantRefusal,
} from '@/cube-backend/shared/cubon-seals';
import {
  granted,
  UnverifiedError,
  verifiedGoogleId,
} from '@/cube-backend/shared/google';
import { sealed } from '@/cube-backend/shared/session';
import {
  type Tending,
  tendingIn,
  type TendRefusal,
} from '@/cube-backend/shared/tending';
import {
  admitted,
  retired,
  type WithAccounts,
} from '@/cube-backend/entities/account/index.node-safe';

import type { Forgotten } from '../live/asked';

/**
 * What answering a request reads beyond the request itself, its `log` the
 * request's own, to which answering adds the route.
 */
export type Answering = WithAccounts & {
  /** The cube's client secret at Google; null where the deploy put none. */
  googleSecret: string | null;
  /** The whole ledger, as the JSON `entriesSchema` reads. */
  ledger: () => Promise<string>;
  /** What is drawn in the restroom of a room key, as the JSON of a `Drawing`, `null` where there is nothing to show. */
  drawn: (room: string) => Promise<string>;
  /** Has the world do something to a drawing, or says why it would not. */
  tend: (tending: Tending) => Promise<TendRefusal | null>;
  /** Whether a claim on a cubon still gets anybody it, by the claim's text, as the JSON `claimableSchema` reads. */
  claimable: (claim: string) => Promise<string>;
  /** Has the world give a player cubons, or says why it would not. */
  grant: (granting: Granting) => Promise<GrantRefusal | null>;
  /** Tells the world that a browser has shown what it was pushed. */
  shown: (browser: Browser) => Promise<void>;
  /** Has the world forget a player who deleted their data. */
  forget: (forgotten: Forgotten) => Promise<void>;
  /** Empties the world of all that was done in it; null where it is no preview's. */
  reset: (() => Promise<void>) | null;
  now: Date;
};

/** Something signed for the server to do. */
const signedRequestSchema = z.object({ token: z.string() });

/** The pages that may call the Worker from a browser. */
export const ORIGINS = new Set([
  'https://vovazakharov.com',
  'https://preview.vovazakharov.com',
  'https://preview2.vovazakharov.com',
  'https://preview3.vovazakharov.com',
  'http://localhost:3000',
]);

/** The CORS headers that let `request`'s page read the answer, if it may. */
function corsOf(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin');
  if (origin === null || !ORIGINS.has(origin)) return { Vary: 'Origin' };
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

/**
 * `POST /session`: signs the token's Google account in with the cube key, and
 * answers with its player's public ID and a session.
 */
async function session(
  request: Request,
  context: Answering,
): Promise<Response> {
  const { token, key } = sessionRequestSchema.parse(await request.json());
  const bearer = await admitted(context, await verifiedGoogleId(token), key);
  if (typeof bearer === 'string') return refused(bearer, context);
  const opening: z.input<typeof sessionSchema> = {
    ...pick(bearer, 'publicId'),
    session: await sealed(context.secret, bearer, context.now),
  };
  return Response.json(opening);
}

/** Turns a key or a session away for `reason`, and logs it. */
function refused(reason: Refusal, { log }: Answering): Response {
  log.info('refused', { reason });
  const refusal: z.input<typeof refusalSchema> = { reason };
  return Response.json(refusal, { status: 403 });
}

/**
 * `POST /forget`: retires a key of the token's Google account, ends every
 * session opened with it, and leaves nothing in the world of the player whose
 * `session` it is. Which key, and whether it may, is `retired`'s to say.
 */
async function forget(request: Request, context: Answering): Promise<Response> {
  const body = forgetRequestSchema.parse(await request.json());
  const googleId = await verifiedGoogleId(body.token);
  const forgotten = await retired(context, googleId, body.session, context.now);
  if (typeof forgotten === 'string') return refused(forgotten, context);
  await context.forget(pick(forgotten, 'marks', 'account'));
  const erasure: z.input<typeof erasureSchema> = pick(forgotten, 'isBegunAnew');
  return Response.json(erasure);
}

/**
 * `POST /google`: Google's tokens for a code its window came back with, or for
 * a refresh token; Google gives them only against the client's secret. They
 * pass through: nothing of them is kept or logged, and the answer names no
 * account.
 */
async function google(request: Request, context: Answering): Promise<Response> {
  const origin = request.headers.get('Origin');
  if (origin === null || !ORIGINS.has(origin))
    return Response.json({ error: 'Not a page of the cube' }, { status: 403 });
  const { googleSecret, log } = context;
  if (googleSecret === null) {
    log.error('unset', { secret: 'GOOGLE_CLIENT_SECRET' });
    return Response.json(
      { error: 'This server was deployed without GOOGLE_CLIENT_SECRET' },
      { status: 503 },
    );
  }
  const asked = googleRequestSchema.parse(await request.json());
  return Response.json(
    await granted(asked, googleSecret, `${origin}${SIGNED_IN_PATH}`),
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

/** An answer of `text`, which is JSON already. */
const asJson = (text: string): Response =>
  new Response(text, { headers: { 'Content-Type': 'application/json' } });

/** `GET /ledger`: everything that lasts in the world, for the nightly copy. */
const ledger = async (_: Request, context: Answering): Promise<Response> =>
  asJson(await context.ledger());

/** `GET /drawing`: the drawing in a restroom, for whoever comes near. */
const drawing = async (
  { url }: Request,
  context: Answering,
): Promise<Response> => asJson(await context.drawn(drawingRoomOf(url)));

/** `GET /cubon`: whether a claim still gets anybody its cubon, for whoever has just opened a link. */
const cubon = async ({ url }: Request, context: Answering): Promise<Response> =>
  asJson(await context.claimable(claimOf(url)));

/** What `request` was signed to have done, as `read` has it. */
async function signedIn<Said>(
  read: (secret: string, token: string, now: Date) => Promise<Said | null>,
  request: Request,
  { secret, now }: Answering,
): Promise<Said> {
  const { token } = signedRequestSchema.parse(await request.json());
  const said = await read(secret, token, now);
  if (said === null) throw new UnverifiedError('Not signed, or too late');
  return said;
}

/** A 204 where it was done, or a 409 with why not, in the words `errors` has for the `refusal`. */
const answered = <Refused extends string>(
  refusal: Refused | null,
  errors: Readonly<Record<Refused, string>>,
): Response =>
  refusal === null
    ? new Response(null, { status: 204 })
    : Response.json({ error: errors[refusal] }, { status: 409 });

const GRANT_ERRORS: Readonly<Record<GrantRefusal, string>> = {
  stranger: 'Nobody of this public ID has signed in',
  twice: 'A cubon of these has been granted before',
};

/** `POST /cubon`: gives a player the cubons that `token`, a `signedGrant`, says, or a 409 and none. */
async function grant(request: Request, context: Answering): Promise<Response> {
  const granting = await signedIn(grantIn, request, context);
  const refusal = await context.grant(granting);
  context.log.info('granted', { count: granting.cubons.length, refusal });
  return answered(refusal, GRANT_ERRORS);
}

/** What the log says of `tending`, which is none of the strokes. */
function toldOf(tending: Tending) {
  if ('fate' in tending) return pick(tending, 'room', 'fate');
  if ('by' in tending) return pick(tending, 'room', 'by');
  if ('brought' in tending) {
    const { room, brought } = tending;
    return { room, brought: pick(brought, 'by', 'at') };
  }
  const { room, strokes } = tending;
  return { room, isRedrawn: strokes !== null };
}

const TEND_ERRORS: Readonly<Record<TendRefusal, string>> = {
  changed: 'The drawing is gone, or was changed since this was signed',
  living: 'A creature climbs out of it, so its strokes are in the code',
  unmade: 'No creature climbs out of it, so it stays its player’s',
  signed: 'It is another player’s',
  taken: 'The room is sold, or a drawing hangs in it',
  'no-restroom': 'The room is no restroom',
  twice: 'The drawing hangs in this world already',
};

/**
 * `POST /drawing`: does to a drawing what `token`, a `signedTending`, says, or
 * answers with a 409 and why not.
 */
async function tend(request: Request, context: Answering): Promise<Response> {
  const tending = await signedIn(tendingIn, request, context);
  const refusal = await context.tend(tending);
  context.log.info('tended', { ...toldOf(tending), refusal });
  return answered(refusal, TEND_ERRORS);
}

/**
 * `POST /shown`: a browser has shown its player the last push sent to it. Its
 * address, which only its push service and the server know, is all that proves
 * it, so an unknown one is answered alike and never logged.
 */
async function shown(request: Request, context: Answering): Promise<Response> {
  await context.shown(browserSchema.parse(await request.json()));
  return new Response(null, { status: 204 });
}

/** The answer at an address nothing is at. */
const missing = (headers: Record<string, string> = {}): Response =>
  Response.json({ error: 'Not found' }, { status: 404, headers });

/** `POST /reset`: a preview's world as it was before anybody came. */
async function reset(_: Request, context: Answering): Promise<Response> {
  if (context.reset === null) return missing();
  await context.reset();
  context.log.info('reset');
  return new Response(null, { status: 204 });
}

const ROUTES: Record<
  string,
  (request: Request, context: Answering) => Promise<Response>
> = {
  [`POST ${SESSION_PATH}`]: session,
  [`POST ${FORGET_PATH}`]: forget,
  [`POST ${GOOGLE_PATH}`]: google,
  [`GET ${LEDGER_PATH}`]: ledger,
  [`GET ${DRAWING_PATH}`]: drawing,
  [`POST ${DRAWING_PATH}`]: tend,
  [`GET ${CUBON_PATH}`]: cubon,
  [`POST ${CUBON_PATH}`]: grant,
  [`POST ${SHOWN_PATH}`]: shown,
  [`POST ${RESET_PATH}`]: reset,
};

/**
 * The status answering a failure that is the caller's fault: a body that
 * does not parse, or a token Google does not vouch for. Null for the
 * Worker's own.
 */
function callerStatusOf(error: unknown): number | null {
  if (error instanceof z.ZodError || error instanceof SyntaxError) return 400;
  if (error instanceof UnverifiedError) return 401;
  return null;
}

/**
 * The Worker's own failure, logged, and answered with a 500 the page can
 * read: the runtime's own 500 carries no CORS header, so the page would see
 * only a failed fetch.
 */
function failed(
  error: unknown,
  cors: Record<string, string>,
  log: Logger,
): Response {
  log.error('failed', errorFields(error));
  return Response.json(
    { error: 'The cube’s server failed' },
    { status: 500, headers: cors },
  );
}

/** The Worker's answer to `request`, readable by the pages it serves. */
export async function answer(
  request: Request,
  context: Answering,
): Promise<Response> {
  const cors = corsOf(request);
  if (request.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: cors });
  const { pathname } = new URL(request.url);
  const route = ROUTES[`${request.method} ${pathname}`];
  if (route === undefined) return missing(cors);
  const log = context.log.with({ route: pathname });
  try {
    const response = await route(request, { ...context, log });
    for (const [name, value] of Object.entries(cors))
      response.headers.set(name, value);
    return response;
  } catch (error) {
    const status = callerStatusOf(error);
    if (status === null || !(error instanceof Error))
      return failed(error, cors, log);
    // The parser quotes the body it choked on, which may hold a token.
    const message = error instanceof SyntaxError ? 'Not JSON' : error.message;
    log.warn('turned away', { status, message });
    return Response.json({ error: message }, { status, headers: cors });
  }
}
