import type { Kit } from '../../kit';
import { aboveOf, nearOf } from './above';
import type { Painter } from './actors';
import { chaseOf, cockpitOf, floorViewOf } from './afar';

/** What paints the games of `kit`'s machine. */
export function painterOf(kit: Kit): Painter {
  switch (kit.view) {
    case 'near': {
      return nearOf(kit);
    }
    case 'floor': {
      return floorViewOf(kit);
    }
    case 'chase': {
      return chaseOf(kit);
    }
    case 'cockpit': {
      return cockpitOf(kit);
    }
    default: {
      return aboveOf(kit);
    }
  }
}
