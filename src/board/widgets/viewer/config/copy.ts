/** The words on the board's own controls; the cards bring theirs. */
export const COPY = {
  fit: { label: 'Fit', title: 'Show everything' },
  zoomOut: { label: '−', title: 'Zoom out' },
  zoomIn: { label: '+', title: 'Zoom in' },
  fresh: { label: 'New', title: 'Go to what was added last, one by one' },
  find: {
    placeholder: 'Find',
    label: 'Find text on the board',
    title: 'Find (Ctrl+F); Enter for the next, Shift+Enter for the one before',
  },
  previous: {
    label: 'The match before',
    title: 'The match before (Shift+Enter)',
  },
  next: { label: 'The next match', title: 'The next match (Enter)' },
  none: 'none',
  freshTag: 'new',
  status: 'Read-only copy.',
} as const;
