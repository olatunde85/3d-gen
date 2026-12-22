/** Backdrops behind a code clip's editor window: gradients, and plain dark. */
export const CLIP_BACKDROPS = {
  night: { label: 'Night', stops: ['#1e2a4a', '#0e1220'] },
  dusk: { label: 'Dusk', stops: ['#5b3a8c', '#d0647a'] },
  ocean: { label: 'Ocean', stops: ['#1b6f8f', '#2a3f8f'] },
  forest: { label: 'Forest', stops: ['#1f5a46', '#0f2a26'] },
  sunrise: { label: 'Sunrise', stops: ['#f0a35e', '#c8508a'] },
  plain: { label: 'Plain', stops: ['#15171d', '#15171d'] },
} as const;
export type ClipBackdrop = keyof typeof CLIP_BACKDROPS;
