const SESSION = 'agent:';

/** The session that wrote an item, by its role; none for a person, whom a board knows only by an opaque id. */
export const authorLabel = (author: string): string | undefined =>
  author.startsWith(SESSION) ? author.slice(SESSION.length) : undefined;
