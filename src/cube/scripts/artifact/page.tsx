import { createRoot } from 'react-dom/client';

import { MetroPage } from '@/cube/pages/cube';

/** Shows the page, its links leading into the cube at `origin`. */
export function shownFrom(origin: string): void {
  const root = document.querySelector('#root');
  if (root === null) throw new Error('index.html holds no #root');
  createRoot(root).render(<MetroPage {...{ origin }} />);
}
