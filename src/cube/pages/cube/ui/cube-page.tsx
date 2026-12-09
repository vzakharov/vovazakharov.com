import COPY from '../config/messages/en.json';
import { CubeStart } from './cube-start';

export function CubePage() {
  return <CubeStart {...COPY} />;
}
