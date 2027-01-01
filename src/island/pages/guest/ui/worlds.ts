import { element, worldNumberSchema } from '@/island/features/flight';

/**
 * The panel that picks a world, telling `choose` which. `showWorld` keeps it on
 * the one actually flown, which another guest may have picked.
 */
export function bindWorlds(
  screen: HTMLVideoElement,
  choose: (value: string) => void,
) {
  const worlds = element('worlds');
  const numberField = element('number');
  if (!(numberField instanceof HTMLInputElement))
    throw new Error('Missing world number');
  const worldInput = numberField;
  let world = '1';

  function showWorld(value: string) {
    world = value;
    element('world').textContent =
      world === '0' ? '#0 Earth' : `World #${world}`;
  }

  function chooseWorld(raw: string) {
    const parsed = worldNumberSchema.safeParse(raw.trim().replace(/^#/, ''));
    if (!parsed.success) {
      worldInput.setCustomValidity(
        'Enter 0 or a positive whole number without leading zeros.',
      );
      worldInput.reportValidity();
      return;
    }
    choose(parsed.data);
    showWorld(parsed.data);
    worlds.hidePopover();
    screen.focus({ preventScroll: true });
  }
  worlds.addEventListener('beforetoggle', () => {
    worldInput.value = world;
    worldInput.setCustomValidity('');
  });
  worldInput.addEventListener('input', () => {
    worldInput.setCustomValidity('');
  });
  worldInput.addEventListener('keydown', (event) => {
    event.stopPropagation();
  });
  worlds.addEventListener('submit', (event) => {
    event.preventDefault();
    chooseWorld(worldInput.value);
  });
  element('earth').addEventListener('click', () => {
    chooseWorld('0');
  });
  element('island').addEventListener('click', () => {
    chooseWorld('1');
  });
  return {
    showWorld,
    close() {
      if (worlds.matches(':popover-open')) worlds.hidePopover();
    },
  };
}
