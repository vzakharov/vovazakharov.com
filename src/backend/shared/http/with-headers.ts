/** What a request is read by, in the DOM's types or in Cloudflare's. */
export type WithHeaders = {
  headers: { get: (name: string) => string | null };
};
