/**
 * A backend's log, one object a line, so that a line is found by its fields;
 * the ray ID among them ties what a Worker logged to what its Durable Object
 * did for the same request.
 */

export { errorFields, type Logger, logger, rayHeaders, rayOf } from './logger';
