import { describe, expect, it } from 'vitest';
import { MEDIA } from '../constants/breakpoints';
import {
  applyPostureToDocument,
  buildSyntheticSegments,
  computeHinge,
  detectDevicePosture,
  readInitialSimulatedPosture,
  readViewportSegments,
  SIM_STORAGE_KEY,
} from './useDevicePosture';

function mockWin({
  innerWidth = 1024,
  innerHeight = 768,
  screen = { width: 1920, height: 1080 },
  coarse = false,
  matches = {},
  devicePostureType = undefined,
  segments = undefined,
  search = '',
  storage = {},
} = {}) {
  const store = { ...storage };
  return {
    innerWidth,
    innerHeight,
    screen,
    navigator: devicePostureType ? { devicePosture: { type: devicePostureType } } : {},
    viewport: segments ? { segments } : undefined,
    visualViewport: undefined,
    matchMedia: (q) => ({ matches: Boolean(matches[q]) || (coarse && q === MEDIA.coarse) }),
    location: { search },
    sessionStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
  };
}

describe('useDevicePosture utilities', () => {
  it('should detect single posture on a standard desktop viewport', () => {
    const state = detectDevicePosture(mockWin());
    expect(state.posture).toBe('single');
    expect(state.isDualScreen).toBe(false);
  });

  it('should detect book posture from horizontal viewport segments', () => {
    const win = mockWin({
      innerWidth: 890,
      innerHeight: 626,
      devicePostureType: 'folded',
      segments: [
        { left: 0, top: 0, width: 431, height: 626, right: 431, bottom: 626 },
        { left: 459, top: 0, width: 431, height: 626, right: 890, bottom: 626 },
      ],
    });
    const state = detectDevicePosture(win);
    expect(state.posture).toBe('book');
    expect(state.isBook).toBe(true);
    expect(state.hinge).toEqual({ x: 431, y: 0, width: 28, height: 626 });
  });

  it('should detect tabletop posture from vertical viewport segments', () => {
    const win = mockWin({
      innerWidth: 626,
      innerHeight: 890,
      devicePostureType: 'folded',
      segments: [
        { left: 0, top: 0, width: 626, height: 431, right: 626, bottom: 431 },
        { left: 0, top: 459, width: 626, height: 431, right: 626, bottom: 890 },
      ],
    });
    const state = detectDevicePosture(win);
    expect(state.posture).toBe('tabletop');
    expect(state.isTabletop).toBe(true);
    expect(state.hinge).toEqual({ x: 0, y: 431, width: 626, height: 28 });
  });

  const OUTER = { width: 466, height: 678 };
  const INNER = { width: 669, height: 951 };

  // Safari's real viewports on iPhone Duo with the fold APIs off, which is how it ships.
  it.each([
    ['cover', 'outer display upright', OUTER, 382, 580],
    ['cover', 'outer display full screen', OUTER, 466, 678],
    ['cover-wide', 'outer display sideways', { width: 678, height: 466 }, 594, 368],
    ['flat', 'inner display upright', INNER, 669, 867],
    ['book', 'inner display sideways', { width: 951, height: 669 }, 951, 585],
    ['cover', 'split view on the inner display', { width: 951, height: 669 }, 385, 571],
  ])('should report %s for the %s without fold APIs', (posture, _label, screen, innerWidth, innerHeight) => {
    const win = mockWin({ screen, innerWidth, innerHeight, coarse: true });
    expect(detectDevicePosture(win).posture).toBe(posture);
  });

  it('should keep the posture while the on-screen keyboard shrinks the window', () => {
    const open = (screen, innerWidth, innerHeight) =>
      detectDevicePosture(mockWin({ screen, innerWidth, innerHeight, coarse: true })).posture;
    expect(open(OUTER, 382, 260)).toBe('cover');
    expect(open(INNER, 669, 480)).toBe('flat');
    expect(open(INNER, 951, 280)).toBe('book');
  });

  it.each([
    ['single', 'an upright iPhone', { width: 402, height: 874 }, 402, 700, true],
    ['cover-wide', 'an iPhone on its side', { width: 402, height: 874 }, 874, 340, true],
    ['single', 'an iPad mini', { width: 744, height: 1133 }, 744, 1050, true],
    ['single', 'a desktop window the size of a Duo', { width: 1920, height: 1080 }, 951, 585, false],
  ])('should report %s for %s', (posture, _label, screen, innerWidth, innerHeight, coarse) => {
    expect(detectDevicePosture(mockWin({ screen, innerWidth, innerHeight, coarse })).posture).toBe(posture);
  });

  it('should turn flat into tabletop in laptop mode and leave other postures alone', () => {
    const flat = mockWin({ screen: INNER, innerWidth: 669, innerHeight: 867, coarse: true });
    const book = mockWin({ screen: INNER, innerWidth: 951, innerHeight: 585, coarse: true });
    expect(detectDevicePosture(flat, null, true).posture).toBe('tabletop');
    expect(detectDevicePosture(flat, null, true).segments).toHaveLength(2);
    expect(detectDevicePosture(book, null, true).posture).toBe('book');
  });

  it('should use the folded posture to pick tabletop when it is reported', () => {
    const state = detectDevicePosture(
      mockWin({ screen: INNER, innerWidth: 669, innerHeight: 867, coarse: true, devicePostureType: 'folded' })
    );
    expect(state.posture).toBe('tabletop');
    // The browser knows, so the manual button isn't offered.
    expect(state.inferred).toBe(false);
  });

  it('should synthesize accurate segments and hinge for simulated postures', () => {
    const state = detectDevicePosture(mockWin({ innerWidth: 900, innerHeight: 600 }), 'book');
    expect(state.posture).toBe('book');
    expect(state.simulated).toBe(true);
    expect(state.segments).toHaveLength(2);
    expect(state.hinge.width).toBe(28);
    expect(state.segments[0].width + state.hinge.width + state.segments[1].width).toBe(900);
  });

  it('should publish posture attributes and CSS custom properties to documentElement', () => {
    const root = document.documentElement;
    const bookState = detectDevicePosture(mockWin({ innerWidth: 890, innerHeight: 626 }), 'book');
    applyPostureToDocument(bookState, document);
    expect(root.getAttribute('data-duo-posture')).toBe('book');
    expect(root.style.getPropertyValue('--duo-hinge-w')).toBe('28px');

    const singleState = detectDevicePosture(mockWin());
    applyPostureToDocument(singleState, document);
    expect(root.getAttribute('data-duo-posture')).toBe('single');
    expect(root.style.getPropertyValue('--duo-hinge-w')).toBe('');
  });

  it('should read simulated posture from URL query param and clear on off', () => {
    const winBook = mockWin({ search: '?duo=book' });
    expect(readInitialSimulatedPosture(winBook, true)).toBe('book');
    expect(winBook.sessionStorage.getItem(SIM_STORAGE_KEY)).toBe('book');

    const winOff = mockWin({ search: '?duo=off', storage: { [SIM_STORAGE_KEY]: 'book' } });
    expect(readInitialSimulatedPosture(winOff, true)).toBeNull();
    expect(winOff.sessionStorage.getItem(SIM_STORAGE_KEY)).toBeNull();
  });

  it('should compute empty hinge for single segment and read visualViewport segments', () => {
    expect(computeHinge(buildSyntheticSegments('flat', mockWin()))).toEqual({ x: 0, y: 0, width: 0, height: 0 });
    expect(readViewportSegments({ visualViewport: { segments: [{ x: 0, y: 0, width: 400, height: 600 }] } })).toHaveLength(1);
  });
});
