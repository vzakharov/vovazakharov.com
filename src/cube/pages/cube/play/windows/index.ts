/**
 * What stands over the walk and holds the body still: all that the player opens
 * there, one at a time, and the menu, which Escape asks for. What each holds is
 * its own sub-slice's; where they are drawn is `canvas`'.
 */

export {
  onEscape,
  useHold,
  type WithMenu,
  type WithOnMenu,
  type WithPaused,
} from './ui/use-hold';
export { useWindows } from './ui/use-windows';
