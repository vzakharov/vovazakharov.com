import { createRoot } from 'react-dom/client';

import { HideAndSeekPage } from '@/hide-and-seek/pages/hide-and-seek';

const root = document.querySelector('#root');
if (root === null) throw new Error('index.html holds no #root');
createRoot(root).render(<HideAndSeekPage />);
