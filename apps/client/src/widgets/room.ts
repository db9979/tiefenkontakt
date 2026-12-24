/** Which light falls into the rooms (room.css): bridge windows go grey at dusk and dark at night. */
export const lightClass = (light = 1): 'day' | 'dusk' | 'night' => (light > 0.6 ? 'day' : light > 0.2 ? 'dusk' : 'night');

export function roomLight(el: HTMLElement, light: number | undefined): void {
  const now = lightClass(light);
  if (el.dataset.light !== now) el.dataset.light = now;
}
