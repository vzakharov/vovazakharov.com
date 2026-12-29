/**
 * Long work cut into steps, so that it can be left after any of them and no
 * frame has to wait for the whole. Here it is run to its end at once, or shared
 * by several who each carry it on from where it was left.
 */

export { finished, once, type Stepped } from './steps';
