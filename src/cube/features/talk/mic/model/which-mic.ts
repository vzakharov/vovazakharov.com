import { pick } from '@/kernel/shared/lib/collections';

/** What tells the microphone of wireless headphones by its name. */
const WIRELESS = /bluetooth|airpods|hands-?free/iu;

/** What tells a computer's own by its name. A phone's is not told: opening it by name turns the phone's loudspeaker on as well. */
const OWN = /built-in|macbook|imac|internal|microphone array/iu;

/** What a page is told of a device; its label is empty until the player has once let the page hear them. */
type Device = Pick<MediaDeviceInfo, 'kind' | 'label' | 'deviceId'>;

/**
 * Which of `devices` to ask the browser for: none by name, which is whichever
 * the player's system has chosen, unless that is in wireless headphones and the
 * computer has a microphone of its own. Bluetooth has no room for a microphone
 * beside good sound, so opening theirs turns all they play into a phone call.
 */
export function whichMic(devices: readonly Device[]): MediaTrackConstraints {
  // A browser tells of the system's choice first.
  const [chosen, ...others] = devices.filter(
    ({ kind }) => kind === 'audioinput',
  );
  if (chosen === undefined || !WIRELESS.test(chosen.label)) return {};
  const own = others.find(
    ({ label }) => OWN.test(label) && !WIRELESS.test(label),
  );
  return own === undefined ? {} : pick(own, 'deviceId');
}
