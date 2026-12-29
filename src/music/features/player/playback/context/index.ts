/**
 * The player as any part of a page reaches it: what is playing, the controls,
 * their labels in the page's language, and the way to the radio's page. The
 * buttons made from these are in `controls` and `bar`.
 */

export { CONTROL_ON } from './ui/control-on';
export {
  PlayerContext,
  type PlayerContextValue,
  type PlayerLabels,
  usePlayer,
  type WithPlayerLabels,
} from './ui/player-context';
export { useOnRadioPage, useOpenRadio } from './ui/use-open-radio';
