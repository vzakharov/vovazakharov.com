import { later } from '@/kernel/shared/lib/later';

/**
 * What runs a machine: the games' language, its engine and its critic, its
 * pictures and its sound. It is most of the arcade's weight and nothing on a
 * floor without cabinets, so a page sends for it when one comes into sight;
 * `check:poison` keeps a plain import from bringing it sooner.
 */
export const machineCode = later(
  async () => import('@/arcade/widgets/machine'),
);
