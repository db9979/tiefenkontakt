/**
 * The console's own symbols, drawn as lines in the colour of the text beside them (no emoji: those
 * look different on every computer and glow in their own colours).
 */
const PATHS = {
  window: '<rect x="1.5" y="4.5" width="9" height="8"/><path d="M5.5 4.5V1.5H14.5V9.5H10.5"/>',
  side: '<rect x="1.5" y="2.5" width="13" height="11"/><path d="M10.5 2.5V13.5M4 6L6 8L4 10"/>',
  sound: '<path d="M2 6H4.5L8 3V13L4.5 10H2ZM10.5 5.5Q12 8 10.5 10.5M12.5 3.5Q15.5 8 12.5 12.5"/>',
  mute: '<path d="M2 6H4.5L8 3V13L4.5 10H2ZM10.5 6L14.5 10M14.5 6L10.5 10"/>',
  gear: '<circle cx="8" cy="8" r="2.2"/><circle cx="8" cy="8" r="4.7"/><path d="M8 1V3.3M8 12.7V15M1 8H3.3M12.7 8H15M3.05 3.05L4.7 4.7M11.3 11.3L12.95 12.95M12.95 3.05L11.3 4.7M4.7 11.3L3.05 12.95"/>',
  fast: '<path class="f" d="M1.5 3.5L7.5 8L1.5 12.5ZM8 3.5L14 8L8 12.5Z"/>',
  play: '<path class="f" d="M4 3L12.5 8L4 13Z"/>',
  pause: '<path class="f" d="M4 3H6.5V13H4ZM9.5 3H12V13H9.5Z"/>',
  stop: '<path class="f" d="M4 4H12V12H4Z"/>',
  undo: '<path d="M5.5 3L2.5 6L5.5 9M2.5 6H10A3.5 3.5 0 0 1 10 13H6"/>',
  centre: '<circle cx="8" cy="8" r="4.5"/><circle class="f" cx="8" cy="8" r="1.2"/><path d="M8 1V3.5M8 12.5V15M1 8H3.5M12.5 8H15"/>',
  line1: '<path d="M3 13L13 3"/>',
  line2: '<path d="M1.5 12L9.5 3M6 13L14 4"/>',
  line0: '<path d="M3 13L13 3" stroke-dasharray="1 3"/>',
  mark: '<path d="M4 4L12 12M12 4L4 12"/>',
  ruler: '<path d="M2.5 13.5L13.5 2.5"/><circle cx="2.5" cy="13.5" r="1.5"/><circle cx="13.5" cy="2.5" r="1.5"/>',
  circle: '<circle cx="8" cy="8" r="5.5"/><path d="M8 8L12 4"/>',
  erase: '<path d="M6 13H14M9.5 2.5L13.5 6.5L7 13H5L2.5 10.5ZM6 6L10 10"/>',
  map: '<rect x="1.5" y="2.5" width="13" height="11"/><rect x="8" y="8" width="4.5" height="3.5"/>',
  cloud: '<path d="M4.5 11.5A2.7 2.7 0 0 1 4.5 6.2A3.7 3.7 0 0 1 11.5 6.5A2.5 2.5 0 0 1 11.8 11.5Z"/><path d="M5 13.5V14.5M8 13.5V14.5M11 13.5V14.5"/>',
  more: '<circle class="f" cx="3" cy="8" r="1.2"/><circle class="f" cx="8" cy="8" r="1.2"/><circle class="f" cx="13" cy="8" r="1.2"/>',
  moon: '<path d="M10 2A6.2 6.2 0 1 0 14 10.5A5.2 5.2 0 0 1 10 2Z"/>',
  sun: '<circle cx="8" cy="8" r="3"/><path d="M8 1V3M8 13V15M1 8H3M13 8H15M3 3L4.5 4.5M11.5 11.5L13 13M13 3L11.5 4.5M4.5 11.5L3 13"/>',
  auto: '<circle cx="8" cy="8" r="5.5"/><path class="f" d="M8 2.5A5.5 5.5 0 0 1 8 13.5Z"/>',
  phone: '<rect x="4" y="1.5" width="8" height="13" rx="1.2"/><path d="M7 12.5H9"/>',
  warn: '<path d="M8 2L14.5 13.5H1.5ZM8 6V9.5M8 11.2V12"/>',
  plane: '<path class="f" d="M7.3 1.5H8.7L9 6L14.5 9.2V10.5L9 9L8.7 12.5L10.5 13.8V14.5L8 14L5.5 14.5V13.8L7.3 12.5L7 9L1.5 10.5V9.2L7 6Z"/>',
  flag: '<path d="M4 14.5V2H12L10 5L12 8H4"/>',
  full: '<path d="M2 6V2H6M10 2H14V6M14 10V14H10M6 14H2V10"/>',
} as const;

export type IconName = keyof typeof PATHS;

/** Inline SVG of a symbol, as tall as the text around it. */
export const icon = (name: IconName): string => `<svg class="ic" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${PATHS[name]}</svg>`;
