import { ArcadePage as Hall } from '@/arcade/pages/arcade';

import { AccountCorner, KeptArcade } from '@/cube/pages/arcade';

/** The arcade's page, open to the players of the cube: in the app layer, which alone may put a page of another app into its own. */
export function ArcadePage() {
  return (
    <KeptArcade>
      <Hall corner={<AccountCorner />} />
    </KeptArcade>
  );
}
