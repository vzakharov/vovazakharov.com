/** The push services of the browsers there are, by host; one with a dot in front is any host under it. */
const HOSTS = [
  'fcm.googleapis.com',
  // Chrome's ahead of its release.
  'jmt17.google.com',
  'updates.push.services.mozilla.com',
  '.notify.windows.com',
  '.push.apple.com',
];

/** Whether `endpoint`, which anybody may have made up, is an address of a browser maker's push service, and so safe to post to. */
export function isPushService(endpoint: string): boolean {
  const { protocol, hostname, port, username, password } = new URL(endpoint);
  return (
    protocol === 'https:' &&
    `${port}${username}${password}` === '' &&
    HOSTS.some((host) =>
      host.startsWith('.') ? hostname.endsWith(host) : hostname === host,
    )
  );
}
