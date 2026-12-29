/**
 * What the page says, in English, and how it is filled in with times, counts
 * and room names; and the legend that tells what the colours of the map mean,
 * with the mark of each. The map itself is drawn by `game`.
 */

export { default as COPY } from './config/messages/en.json';
export { calledBy, clock, filled, type WithCopy } from './lib/worded';
export { Legend } from './ui/legend';
export { default as marks } from './ui/legend.module.scss';
