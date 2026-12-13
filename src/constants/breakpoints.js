/*
 * Shared responsive breakpoints. CSS custom properties can't be used inside @media, so the CSS
 * files repeat these literal values — keep them in step with this file:
 *
 *   small   (max-width: 480px)      narrow phones
 *   phone   (max-width: 600px)      phones
 *   tablet  (max-width: 767.98px)   phones + small tablets; desktop layout starts at 768px
 *   touch   (hover: none) and (pointer: coarse)
 *
 * The tablet edge is written as 767.98px (not 767 or 768) so it never overlaps the
 * (min-width: 768px) queries and fractional widths fall on exactly one side.
 */
export const BREAKPOINTS = Object.freeze({
  small: 480,
  phone: 600,
  desktop: 768,
});

/**
 * Reference CSS-pixel dimensions for iPhone Duo hardware postures (3x DPR):
 *   cover: ~466x678 (5.4" outer display — noticeably wider & shorter than standard iPhones)
 *   inner: ~890x626 landscape / ~626x890 portrait (7.6" inner display)
 */
export const DUO_DIMENSIONS = Object.freeze({
  coverWidth: 466,
  coverHeight: 678,
  innerLandscapeWidth: 890,
  innerLandscapeHeight: 626,
  innerPortraitWidth: 626,
  innerPortraitHeight: 890,
  defaultHingeSize: 28,
});

export const MEDIA = Object.freeze({
  small: `(max-width: ${BREAKPOINTS.small}px)`,
  phone: `(max-width: ${BREAKPOINTS.phone}px)`,
  tablet: `(max-width: ${BREAKPOINTS.desktop - 0.02}px)`,
  desktop: `(min-width: ${BREAKPOINTS.desktop}px)`,
  touch: '(hover: none) and (pointer: coarse)',
  folded: '(device-posture: folded)',
  continuous: '(device-posture: continuous)',
  book: '(horizontal-viewport-segments: 2)',
  tabletop: '(vertical-viewport-segments: 2)',
  duoCover: '(min-width: 420px) and (max-width: 500px) and (max-height: 740px) and (pointer: coarse)',
  duoInnerFlat: '(min-width: 600px) and (max-width: 960px) and (pointer: coarse)',
});
