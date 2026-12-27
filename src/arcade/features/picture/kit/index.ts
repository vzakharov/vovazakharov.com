/**
 * How one machine looks, settled once from its dice: its screen, the view its
 * board is shown in, its inks, letters and cast, and how the glass is shared
 * between the board and the figures. The kinds of screen themselves are
 * `hardware`'s.
 */

export { type Fixed, VIEWS } from './lib/choose';
export { type Kit, kitOf, type Looping } from './lib/kit';
export { boardIn, type Celled, type OnField } from './lib/layout';
export { type Outer, outerOf } from './lib/outer';
