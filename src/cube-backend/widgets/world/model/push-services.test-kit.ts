import type { Pushed } from '@/cube-backend/shared/web-push';

/** What a push service is asked to tell a browser, and for how long. */
type Push = { endpoint: string; seconds: number };

/** Push services in place of the browser makers': all they were `sent`, the addresses no browser answers to, and whether they fail. */
export function pushServices() {
  const sent: Push[] = [];
  const gone = new Set<string>();
  const state = { isDown: false };
  return {
    sent,
    gone,
    state,
    pushKey: 'k'.repeat(87),
    push: async (endpoint: string, seconds: number): Promise<Pushed> => {
      await Promise.resolve(sent.push({ endpoint, seconds }));
      if (state.isDown) throw new Error('A push service answered 500');
      return gone.has(endpoint) ? 'gone' : 'sent';
    },
  };
}
