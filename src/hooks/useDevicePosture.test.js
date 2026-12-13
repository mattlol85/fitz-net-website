import { describe, expect, it } from 'vitest';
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
    navigator: devicePostureType ? { devicePosture: { type: devicePostureType } } : {},
    viewport: segments ? { segments } : undefined,
    visualViewport: undefined,
    matchMedia: (q) => ({ matches: Boolean(matches[q]) }),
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
    expect(state.isFolded).toBe(false);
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
    expect(state.isFolded).toBe(true);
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

  it('should detect cover and flat postures via media queries', () => {
    const coverWin = mockWin({
      innerWidth: 466,
      innerHeight: 678,
      matches: { '(min-width: 420px) and (max-width: 500px) and (max-height: 740px) and (pointer: coarse)': true },
    });
    expect(detectDevicePosture(coverWin).posture).toBe('cover');

    const flatWin = mockWin({
      innerWidth: 890,
      innerHeight: 626,
      devicePostureType: 'continuous',
      matches: { '(min-width: 600px) and (max-width: 960px) and (pointer: coarse)': true },
    });
    expect(detectDevicePosture(flatWin).posture).toBe('flat');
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
    expect(root.getAttribute('data-duo-folded')).toBe('true');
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
