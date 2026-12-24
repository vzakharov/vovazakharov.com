const LEVELS = ['info', 'warn', 'error'] as const;

type Level = (typeof LEVELS)[number];

/**
 * Where a logger writes each line: the runtime's `console`, whose objects
 * Cloudflare's Workers Logs keeps as searchable fields, or a test's recorder.
 */
export type Sink = Record<Level, (line: object) => void>;

/** What a line says beyond its level and event. */
type Fields = Record<string, unknown>;

/**
 * Writes one object a line: its level, what happened, and the fields of the
 * context it was made in, which a line's own fields extend but never replace.
 */
export type Logger = Record<Level, (event: string, fields?: Fields) => void> & {
  /** A logger whose every line also carries `fields`. */
  with: (fields: Fields) => Logger;
};

/** A logger writing to `sink`, every line carrying `context`. */
export function logger(sink: Sink, context: Fields = {}): Logger {
  const at =
    (level: Level) =>
    (event: string, fields: Fields = {}): void => {
      sink[level]({ ...fields, ...context, level, event });
    };
  return {
    info: at('info'),
    warn: at('warn'),
    error: at('error'),
    with: (fields) => logger(sink, { ...context, ...fields }),
  };
}

/** `error` as fields a line can carry, whatever was thrown. */
export function errorFields(
  error: unknown,
): Pick<Error, 'name' | 'message' | 'stack'> {
  const { name, message, stack } =
    error instanceof Error ? error : new Error(String(error));
  return { name, message, stack };
}

/** The header carrying the ray ID from the Worker to its Durable Objects. */
const RAY_HEADER = 'X-Worker-Ray';

/**
 * The ray ID Cloudflare gave the request that reached the Worker: its own
 * `cf-ray` there, and the Worker's forwarded header in a Durable Object.
 */
export const rayOf = (request: Request): string | null =>
  request.headers.get('cf-ray') ?? request.headers.get(RAY_HEADER);

/** The headers a Durable Object's request carries to log under `ray`. */
export const rayHeaders = (ray: string | null): Record<string, string> =>
  ray === null ? {} : { [RAY_HEADER]: ray };
