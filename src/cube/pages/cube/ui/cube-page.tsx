import { BUILD_YEAR } from '@/kernel/shared/config/index.server-only';

import { ACCOUNT_COPY } from '@/cube/widgets/account-window';

import COPY from '../config/messages/en.json';
import { CubeStart } from './cube-start';

/** The year the cube opened, where its copyright starts. */
const FIRST_YEAR = 2026;

const YEARS =
  BUILD_YEAR > FIRST_YEAR
    ? `${String(FIRST_YEAR)}–${String(BUILD_YEAR)}`
    : String(FIRST_YEAR);

export function CubePage() {
  return <CubeStart {...COPY} account={ACCOUNT_COPY} copyrightYears={YEARS} />;
}
