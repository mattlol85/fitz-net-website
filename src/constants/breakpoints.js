/*
 * Shared responsive breakpoints. CSS custom properties can't be used inside @media, so the CSS
 * files repeat these literal values — keep them in step with this file:
 *
 *   small   (max-width: 480px)      narrow phones
 *   phone   (max-width: 600px)      phones
 *   tablet  (max-width: 767.98px)   phones + small tablets; desktop layout starts at 768px
 *   narrow  (max-width: 1024px)     tablets + small windows
 *   touch   (hover: none) and (pointer: coarse)
 *
 * The tablet edge is written as 767.98px (not 767 or 768) so it never overlaps the
 * (min-width: 768px) queries and fractional widths fall on exactly one side.
 */
export const BREAKPOINTS = Object.freeze({
  small: 480,
  phone: 600,
  desktop: 768,
  narrow: 1024,
});

/**
 * iPhone Duo sizes in CSS px.
 *
 * Safari ships the fold APIs (device-posture, viewport-segments) switched off behind feature flags, so
 * posture is worked out from the size of the display the page is on; see hooks/useDevicePosture.js.
 *
 * `screens` are the two displays (short x long side). `viewports` are what Safari actually gives a page
 * once its own bars are drawn (width x small-viewport height), from WebKit's table:
 * https://webkit.org/blog/18486/webkit-features-for-safari-27-1/
 */
export const DUO = Object.freeze({
  screens: Object.freeze({
    outer: Object.freeze({ short: [440, 500], long: [640, 740] }), // 466 x 678
    inner: Object.freeze({ short: [600, 760], long: [840, 1000] }), // 669 x 951
  }),
  viewports: Object.freeze({
    cover: Object.freeze({ width: 382, height: 580 }),
    'cover-wide': Object.freeze({ width: 594, height: 368 }),
    flat: Object.freeze({ width: 669, height: 867 }),
    book: Object.freeze({ width: 951, height: 585 }),
    split: Object.freeze({ width: 385, height: 571 }), // one of two windows side by side; laid out as cover
  }),
  // Gap kept clear over the crease when the browser doesn't report a hinge.
  creaseGap: 28,
});

export const MEDIA = Object.freeze({
  small: `(max-width: ${BREAKPOINTS.small}px)`,
  phone: `(max-width: ${BREAKPOINTS.phone}px)`,
  tablet: `(max-width: ${BREAKPOINTS.desktop - 0.02}px)`,
  narrow: `(max-width: ${BREAKPOINTS.narrow}px)`,
  desktop: `(min-width: ${BREAKPOINTS.desktop}px)`,
  touch: '(hover: none) and (pointer: coarse)',
  coarse: '(pointer: coarse)',
  folded: '(device-posture: folded)',
  book: '(horizontal-viewport-segments: 2)',
  tabletop: '(vertical-viewport-segments: 2)',
});
