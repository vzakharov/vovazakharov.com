/** The page's own element `id`, which its HTML is bound to have. */
export function element(id: string) {
  const found = document.querySelector<HTMLElement>(`#${id}`);
  if (!found) throw new Error(`Missing element ${id}`);
  return found;
}

/**
 * The secret after the page's `#`, taken out of the address bar and history so
 * that a shared screen or a copied address does not give it away.
 */
export function takeKey() {
  const code = location.hash.slice(1);
  history.replaceState(null, '', `${location.pathname}${location.search}`);
  return code;
}
