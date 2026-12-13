import { useEffect, useState } from 'react';
import { DUO_DIMENSIONS, MEDIA } from '../constants/breakpoints';

export const SIM_POSTURES = Object.freeze(['cover', 'flat', 'book', 'tabletop']);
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
  const w = win?.innerWidth || DUO_DIMENSIONS.innerLandscapeWidth;
  const h = win?.innerHeight || DUO_DIMENSIONS.innerLandscapeHeight;
  const hingeSize = DUO_DIMENSIONS.defaultHingeSize;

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

/** Pure posture resolver: inspects W3C Device Posture, Viewport Segments, CSS media queries, and optional simulator override. */
export function detectDevicePosture(win = window, simulatedPosture = null) {
  if (simulatedPosture && SIM_POSTURES.includes(simulatedPosture)) {
    const segments = buildSyntheticSegments(simulatedPosture, win);
    const hinge = computeHinge(segments);
    const isBook = simulatedPosture === 'book';
    const isTabletop = simulatedPosture === 'tabletop';
    const isFolded = isBook || isTabletop;
    return {
      posture: simulatedPosture,
      isFolded,
      isBook,
      isTabletop,
      isCover: simulatedPosture === 'cover',
      isFlat: simulatedPosture === 'flat',
      isDualScreen: isFolded,
      segments,
      hinge,
      simulated: true,
    };
  }

  const rawSegments = readViewportSegments(win);
  const apiPosture = win?.navigator?.devicePosture?.type;
  const mediaFolded = safeMatchMedia(win, MEDIA.folded);
  const mediaBook = safeMatchMedia(win, MEDIA.book);
  const mediaTabletop = safeMatchMedia(win, MEDIA.tabletop);

  const isFolded = apiPosture === 'folded' || mediaFolded;

  let isBook = mediaBook;
  let isTabletop = mediaTabletop;

  if (rawSegments.length >= 2) {
    const [a, b] = rawSegments;
    if (b.left >= a.right && a.top === b.top) {
      isBook = true;
      isTabletop = false;
    } else if (b.top >= a.bottom && a.left === b.left) {
      isTabletop = true;
      isBook = false;
    }
  } else if (isFolded && !isBook && !isTabletop) {
    // Folded posture reported without explicit segment count: infer hinge axis from orientation.
    const w = win?.innerWidth || 0;
    const h = win?.innerHeight || 0;
    if (w >= h) isBook = true;
    else isTabletop = true;
  }

  let posture = 'single';
  let isCover = false;
  let isFlat = false;

  if (isBook) {
    posture = 'book';
  } else if (isTabletop) {
    posture = 'tabletop';
  } else if (safeMatchMedia(win, MEDIA.duoCover)) {
    posture = 'cover';
    isCover = true;
  } else if (apiPosture === 'continuous' && safeMatchMedia(win, MEDIA.duoInnerFlat)) {
    posture = 'flat';
    isFlat = true;
  } else if (safeMatchMedia(win, MEDIA.duoInnerFlat)) {
    posture = 'flat';
    isFlat = true;
  }

  const segments = rawSegments.length > 0 ? rawSegments : buildSyntheticSegments(posture, win);
  const hinge = computeHinge(segments);

  return {
    posture,
    isFolded: isFolded || isBook || isTabletop,
    isBook,
    isTabletop,
    isCover,
    isFlat,
    isDualScreen: isBook || isTabletop,
    segments,
    hinge,
    simulated: false,
  };
}

/** Publish posture state onto <html> data attributes and CSS custom properties. */
export function applyPostureToDocument(state, doc = document) {
  const root = doc?.documentElement;
  if (!root) return;

  root.setAttribute('data-duo-posture', state.posture);
  root.setAttribute('data-duo-folded', String(Boolean(state.isFolded)));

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

/**
 * Tracks iPhone Duo hardware posture and viewport segments via W3C Device Posture API,
 * Viewport Segments API, CSS media queries, and optional dev-only simulation.
 */
export default function useDevicePosture(simulatedPosture = null) {
  const [state, setState] = useState(() => detectDevicePosture(window, simulatedPosture));

  useEffect(() => {
    const update = () => {
      const next = detectDevicePosture(window, simulatedPosture);
      applyPostureToDocument(next, document);
      setState(next);
    };

    update();

    const postureApi = navigator?.devicePosture;
    postureApi?.addEventListener?.('change', update);

    const queries = [MEDIA.folded, MEDIA.book, MEDIA.tabletop, MEDIA.duoCover, MEDIA.duoInnerFlat];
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
  }, [simulatedPosture]);

  return state;
}
