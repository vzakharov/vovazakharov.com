import { COPY } from '../../copy';
import { ControlsHint, IslandCanvas } from '../../screen';

export function IslandPage() {
  return (
    <>
      <IslandCanvas label={COPY.canvas} />
      <ControlsHint />
    </>
  );
}
