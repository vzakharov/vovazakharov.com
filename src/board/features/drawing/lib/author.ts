const SESSION = 'agent:';

/** The role of the session that wrote an item; none for a person, whose id names nobody. */
export const authorLabel = (author: string): string | undefined =>
  author.startsWith(SESSION) ? author.slice(SESSION.length) : undefined;
