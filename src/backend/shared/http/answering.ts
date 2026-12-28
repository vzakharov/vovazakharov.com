import type * as CF from '@cloudflare/workers-types';

import { pick } from '@/kernel/shared/lib/collections';

declare const Response: typeof CF.Response;

/** A request turned away: `status`, and `message` as the body the caller reads. */
export class RefusedError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'RefusedError';
    this.status = status;
  }
}

/**
 * Lets a handler return plain data and still answer a request: what it returns
 * goes out as JSON that no cache keeps, a `RefusedError` it throws as that
 * status, and a `Response` it built itself, a WebSocket upgrade say, as it is.
 * Any other error propagates to the runtime, which logs it and answers 500.
 *
 * Decorates a class's method, `@answering`, or wraps a function. A decorated
 * method is declared to return `Promise<unknown>`, since TypeScript lets no
 * decorator change the type a method has.
 */
export function answering<This, Args extends unknown[]>(
  handler: (this: This, ...args: Args) => unknown,
) {
  return async function answer(
    this: This,
    ...args: Args
  ): Promise<CF.Response> {
    try {
      const answered = await handler.apply(this, args);
      return answered instanceof Response
        ? answered
        : Response.json(answered, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
      if (error instanceof RefusedError)
        return new Response(error.message, pick(error, 'status'));
      throw error;
    }
  };
}
