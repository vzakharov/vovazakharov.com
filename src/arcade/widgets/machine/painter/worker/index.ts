/**
 * The painter, who works beside the page so that no frame waits: asked, it
 * paints a machine's sign, its starting up, or its glass while nobody plays.
 * What an idle glass shows at a moment is `attract`'s, and the asks themselves
 * are `asks`'. The picture of a game being played is `play`'s.
 */

export { painterOf } from './model/painter';
export { summonPainter } from './model/summon';
