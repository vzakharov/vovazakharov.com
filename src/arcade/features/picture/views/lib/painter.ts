import type { Kit } from '../../kit';
import { aboveOf, nearOf } from './above';
import type { Painter } from './actors';
import { chaseOf, cockpitOf, floorViewOf } from './afar';
import { raisedOf } from './raised';
import { towerOf } from './tower';
import { tunnelOf } from './tunnel';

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
    case 'raised': {
      return raisedOf(kit);
    }
    case 'tunnel': {
      return tunnelOf(kit);
    }
    case 'tower': {
      return towerOf(kit);
    }
    case 'above': {
      return aboveOf(kit);
    }
    default: {
      throw new TypeError(`Not a view: ${String(kit.view satisfies never)}`);
    }
  }
}
