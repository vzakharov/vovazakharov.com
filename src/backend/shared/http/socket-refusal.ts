import type { WithHeaders } from './with-headers';

/**
 * The status that turns `request` away from a WebSocket: 403 when its page is
 * on none of `origins`, 426 when it asks for no upgrade. A browser sets
 * `Origin` itself and CORS never applies to a socket, so this check alone
 * keeps other sites' pages out.
 */
export function socketRefusal(
  request: WithHeaders & { method: string },
  origins: ReadonlySet<string>,
): 403 | 426 | undefined {
  if (!origins.has(request.headers.get('Origin') ?? '')) return 403;
  if (
    request.method !== 'GET' ||
    request.headers.get('Upgrade')?.toLowerCase() !== 'websocket'
  )
    return 426;
  return undefined;
}
