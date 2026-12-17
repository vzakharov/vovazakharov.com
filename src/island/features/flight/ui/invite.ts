export function element(id: string) {
  const found = document.querySelector<HTMLElement>(`#${id}`);
  if (!found) throw new Error(`Missing element ${id}`);
  return found;
}

export function takeKey() {
  const code = location.hash.slice(1);
  history.replaceState(null, '', location.pathname);
  return code;
}
