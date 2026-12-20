import { useEffect, useState } from 'react';
import { BREAKPOINTS, DUO, MEDIA } from '../constants/breakpoints';

/*
 * Postures, published as <html data-duo-posture="...">:
 *
 *   cover       Duo outer display upright, or one of two split-view windows on the inner display
 *   cover-wide  Duo outer display sideways, and any other phone in landscape: wide but very short
 *   flat        Duo inner display upright: a small portrait tablet
 *   book        Duo inner display sideways: two pages with the crease between them. Used whether it is
 *               fully open or half folded, because Safari doesn't say which by default
 *   tabletop    Duo inner display upright and bent like a laptop: content on top, controls below. Comes
 *               from the fold APIs where they're on, otherwise from the Laptop mode button
 *   single      everything else
 */
export const SIM_POSTURES = Object.freeze(['cover', 'cover-wide', 'flat', 'book', 'tabletop']);
export const SIM_STORAGE_KEY = 'duo.sim.posture';

const EMPTY_HINGE = Object.freeze({ x: 0, y: 0, width: 0, height: 0 });

function safeMatchMedia(win, query) {
  try {
    return Boolean(win?.matchMedia?.(query)?.matches);
  } catch {
    return false;
  }
}

/** Read logical viewport segments from either W3C window.viewport or WebKit/Chromium visualViewport. */
export function readViewportSegments(win = window) {
  const segs = win?.viewport?.segments ?? win?.visualViewport?.segments;
  if (!Array.isArray(segs) || segs.length === 0) return [];
  return segs.map((s) => ({
    x: s.x ?? s.left ?? 0,
    y: s.y ?? s.top ?? 0,
    left: s.left ?? s.x ?? 0,
    top: s.top ?? s.y ?? 0,
    width: s.width ?? 0,
    height: s.height ?? 0,
    right: s.right ?? (s.left ?? s.x ?? 0) + (s.width ?? 0),
    bottom: s.bottom ?? (s.top ?? s.y ?? 0) + (s.height ?? 0),
  }));
}

/** Build synthetic viewport segments for the dev simulator (or when CSS media queries match without JS segments). */
export function buildSyntheticSegments(posture, win = window) {
  const w = win?.innerWidth || DUO.viewports.book.width;
  const h = win?.innerHeight || DUO.viewports.book.height;
  const hingeSize = DUO.creaseGap;

  if (posture === 'book') {
    const segW = Math.max(0, Math.floor((w - hingeSize) / 2));
    const rightX = segW + hingeSize;
    const rightW = Math.max(0, w - rightX);
    return [
      { x: 0, y: 0, left: 0, top: 0, width: segW, height: h, right: segW, bottom: h },
      { x: rightX, y: 0, left: rightX, top: 0, width: rightW, height: h, right: w, bottom: h },
    ];
  }

  if (posture === 'tabletop') {
    const segH = Math.max(0, Math.floor((h - hingeSize) / 2));
    const bottomY = segH + hingeSize;
    const bottomH = Math.max(0, h - bottomY);
    return [
      { x: 0, y: 0, left: 0, top: 0, width: w, height: segH, right: w, bottom: segH },
      { x: 0, y: bottomY, left: 0, top: bottomY, width: w, height: bottomH, right: w, bottom: h },
    ];
  }

  return [{ x: 0, y: 0, left: 0, top: 0, width: w, height: h, right: w, bottom: h }];
}

/** Compute the physical hinge rectangle separating two adjacent segments. */
export function computeHinge(segments) {
  if (!segments || segments.length < 2) return EMPTY_HINGE;
  const [a, b] = segments;
  // Horizontal split (side-by-side Book posture)
  if (b.left >= a.right && a.top === b.top) {
    return {
      x: a.right,
      y: a.top,
      width: Math.max(0, b.left - a.right),
      height: Math.max(a.height, b.height),
    };
  }
  // Vertical split (top/bottom Tabletop posture)
  if (b.top >= a.bottom && a.left === b.left) {
    return {
      x: a.left,
      y: a.bottom,
      width: Math.max(a.width, b.width),
      height: Math.max(0, b.top - a.bottom),
    };
  }
  return EMPTY_HINGE;
}

/** Read a dev-only simulated posture from `?duo=...` or sessionStorage. */
export function readInitialSimulatedPosture(win = window, allowSim = import.meta.env.DEV) {
  if (!allowSim || !win) return null;
  try {
    const params = new URLSearchParams(win.location?.search || '');
    const fromUrl = params.get('duo')?.toLowerCase();
    if (fromUrl === 'real' || fromUrl === 'off' || fromUrl === 'none') {
      win.sessionStorage?.removeItem(SIM_STORAGE_KEY);
      return null;
    }
    if (fromUrl && SIM_POSTURES.includes(fromUrl)) {
      win.sessionStorage?.setItem(SIM_STORAGE_KEY, fromUrl);
      return fromUrl;
    }
    const stored = win.sessionStorage?.getItem(SIM_STORAGE_KEY);
    if (stored && SIM_POSTURES.includes(stored)) return stored;
  } catch {
    // Ignore storage/URL errors in restricted contexts.
  }
  return null;
}

const within = (value, [min, max]) => value >= min && value <= max;

/** Which Duo display the page is on ('outer', 'inner' or null), judged by the screen's CSS size. */
export function duoScreen(win = window) {
  const { width = 0, height = 0 } = win?.screen || {};
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  return Object.keys(DUO.screens).find(
    (name) => within(short, DUO.screens[name].short) && within(long, DUO.screens[name].long)
  ) ?? null;
}

/**
 * Posture from sizes alone, for browsers that don't report the fold. Works from the window's width and
 * the screen's size, never the window's height: the on-screen keyboard can shrink that, and the layout
 * must not flip while someone is typing.
 */
export function postureFromSize(win = window) {
  if (!safeMatchMedia(win, MEDIA.coarse)) return 'single';

  const w = win?.innerWidth || 0;
  const screen = duoScreen(win);
  if (screen === 'inner') {
    if (w >= 840) return 'book';
    return w >= BREAKPOINTS.phone ? 'flat' : 'cover';
  }

  // A phone on its side is wider than its own short edge, keyboard or not.
  const { width: sw = 0, height: sh = 0 } = win?.screen || {};
  const short = Math.min(sw, sh);
  const sideways = short > 0 && short < BREAKPOINTS.phone && w >= 540 && w > short;
  if (sideways) return 'cover-wide';
  return screen === 'outer' ? 'cover' : 'single';
}

function buildState(posture, { segments, simulated = false, inferred = false, win }) {
  const isBook = posture === 'book';
  const isTabletop = posture === 'tabletop';
  const list = segments?.length > 0 ? segments : buildSyntheticSegments(posture, win);
  return {
    posture,
    isBook,
    isTabletop,
    isCover: posture === 'cover',
    isCoverWide: posture === 'cover-wide',
    isFlat: posture === 'flat',
    isDualScreen: isBook || isTabletop,
    segments: list,
    hinge: computeHinge(list),
    simulated,
    inferred,
  };
}

/**
 * Pure posture resolver. In order: the dev simulator, the fold APIs (real segments), then sizes.
 * `laptopMode` is the person's own choice, for browsers that can't tell the phone is bent: it turns
 * flat into tabletop and does nothing in any other posture.
 */
export function detectDevicePosture(win = window, simulatedPosture = null, laptopMode = false) {
  if (simulatedPosture && SIM_POSTURES.includes(simulatedPosture)) {
    const posture = simulatedPosture === 'flat' && laptopMode ? 'tabletop' : simulatedPosture;
    return buildState(posture, { simulated: true, inferred: simulatedPosture === 'flat', win });
  }

  const segments = readViewportSegments(win);
  if (segments.length >= 2) {
    const [a, b] = segments;
    if (b.left >= a.right && a.top === b.top) return buildState('book', { segments, win });
    if (b.top >= a.bottom && a.left === b.left) return buildState('tabletop', { segments, win });
  }
  if (safeMatchMedia(win, MEDIA.book)) return buildState('book', { win });
  if (safeMatchMedia(win, MEDIA.tabletop)) return buildState('tabletop', { win });

  const posture = postureFromSize(win);
  const folded = win?.navigator?.devicePosture?.type === 'folded' || safeMatchMedia(win, MEDIA.folded);
  if (posture === 'flat') {
    return buildState(folded || laptopMode ? 'tabletop' : 'flat', { inferred: !folded, win });
  }
  return buildState(posture, { win });
}

/** Publish posture state onto <html> data attributes and CSS custom properties. */
export function applyPostureToDocument(state, doc = document) {
  const root = doc?.documentElement;
  if (!root) return;

  root.setAttribute('data-duo-posture', state.posture);

  const [seg0, seg1] = state.segments || [];
  if (state.isBook && seg0 && seg1) {
    root.style.setProperty('--duo-seg-0-w', `${Math.round(seg0.width)}px`);
    root.style.setProperty('--duo-seg-1-w', `${Math.round(seg1.width)}px`);
    root.style.setProperty('--duo-hinge-w', `${Math.round(state.hinge.width)}px`);
    root.style.removeProperty('--duo-seg-0-h');
    root.style.removeProperty('--duo-seg-1-h');
    root.style.removeProperty('--duo-hinge-h');
  } else if (state.isTabletop && seg0 && seg1) {
    root.style.setProperty('--duo-seg-0-h', `${Math.round(seg0.height)}px`);
    root.style.setProperty('--duo-seg-1-h', `${Math.round(seg1.height)}px`);
    root.style.setProperty('--duo-hinge-h', `${Math.round(state.hinge.height)}px`);
    root.style.removeProperty('--duo-seg-0-w');
    root.style.removeProperty('--duo-seg-1-w');
    root.style.removeProperty('--duo-hinge-w');
  } else {
    root.style.removeProperty('--duo-seg-0-w');
    root.style.removeProperty('--duo-seg-1-w');
    root.style.removeProperty('--duo-hinge-w');
    root.style.removeProperty('--duo-seg-0-h');
    root.style.removeProperty('--duo-seg-1-h');
    root.style.removeProperty('--duo-hinge-h');
  }
}

/** Tracks the current posture and keeps the <html> attribute and custom properties in step with it. */
export default function useDevicePosture(simulatedPosture = null, laptopMode = false) {
  const [state, setState] = useState(() => detectDevicePosture(window, simulatedPosture, laptopMode));

  useEffect(() => {
    const update = () => {
      const next = detectDevicePosture(window, simulatedPosture, laptopMode);
      applyPostureToDocument(next, document);
      setState(next);
    };

    update();

    const postureApi = navigator?.devicePosture;
    postureApi?.addEventListener?.('change', update);

    const queries = [MEDIA.folded, MEDIA.book, MEDIA.tabletop, MEDIA.coarse];
    const mqls = queries
      .map((q) => {
        try {
          return window.matchMedia?.(q);
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    mqls.forEach((mql) => mql.addEventListener?.('change', update));
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener?.('resize', update);

    return () => {
      postureApi?.removeEventListener?.('change', update);
      mqls.forEach((mql) => mql.removeEventListener?.('change', update));
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener?.('resize', update);
    };
  }, [simulatedPosture, laptopMode]);

  return state;
}
