/**
 * A genome made into a design as hard as is asked, or into none where its genes
 * do not go together; all at once, or a gene at a time for whoever is still
 * choosing the next. Choosing them is `sentence`'s, and what the last of them
 * leaves open is `finish`'s.
 */

export {
  compile,
  type Compiled,
  linksFor,
  startOn,
  type Writing,
} from './model/compile';
