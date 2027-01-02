import { stuffSource } from '@/cube/entities/theme';

import { TRAIN_STAGE } from './train-stage.shader.generated';

/** The trains' whole shader. */
export const trainSource = (): string => stuffSource(TRAIN_STAGE);
