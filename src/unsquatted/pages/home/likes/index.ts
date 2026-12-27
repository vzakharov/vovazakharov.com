/**
 * The names a visitor has liked, kept from visit to visit where the browser
 * allows, and the heart that likes one. A like is a bare name, or a domain
 * where one zone is preferred; a name has one like at most. The list of them on
 * the page is `shortlist`.
 */

export { nameOf, parseLiked, preferredOf } from './lib/liked';
export { LikeButton } from './ui/like-button';
export { LikesProvider, useLikes } from './ui/likes-state';
