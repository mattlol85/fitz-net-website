import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SITES, detectSiteId } from './site';
import { applyThemeToDocument, getInitialTheme } from './theme';

const setOsDark = (dark) => vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: dark })));

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-site');
  document.head.innerHTML = '';
});

describe('getInitialTheme', () => {
  it('should use the stored choice over the OS setting', () => {
    setOsDark(true);
    localStorage.setItem('theme', 'light');
    expect(getInitialTheme(SITES.fitznet)).toBe('light');
  });

  it('should follow the OS on Fitz-Net and start light on Lori-Net', () => {
    setOsDark(true);
    expect(getInitialTheme(SITES.fitznet)).toBe('dark');
    expect(getInitialTheme(SITES.lori)).toBe('light');
  });
});

describe('applyThemeToDocument', () => {
  it('should set data-theme and the browser chrome colour', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#ffffff">';
    applyThemeToDocument('dark', SITES.lori);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.querySelector('meta[name="theme-color"]').content).toBe(SITES.lori.themeColor.dark);
  });
});

// index.html can't import theme.js without waiting for the bundle, so it repeats the rules inline.
describe('index.html pre-paint script', () => {
  const page = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html');
  const code = page.querySelector('head script:not([src]):not([type])').textContent;
  const run = (hostname, storage = localStorage) =>
    new Function('location', 'localStorage', 'matchMedia', code)({ hostname }, storage, window.matchMedia);

  it('should agree with getInitialTheme and detectSiteId in every case', () => {
    for (const hostname of ['fitznet.org', 'lori.fitznet.org']) {
      for (const stored of [null, 'light', 'dark']) {
        for (const osDark of [true, false]) {
          setOsDark(osDark);
          localStorage.clear();
          if (stored) localStorage.setItem('theme', stored);
          run(hostname);

          const siteId = detectSiteId({ hostname }, { DEV: false, MODE: 'production' });
          const { site, theme } = document.documentElement.dataset;
          expect({ hostname, stored, osDark, site, theme }).toEqual({
            hostname, stored, osDark, site: siteId, theme: getInitialTheme(SITES[siteId]),
          });
        }
      }
    }
  });

  it('should not throw when storage is blocked', () => {
    setOsDark(true);
    const blocked = { getItem: () => { throw new Error('SecurityError'); } };
    expect(() => run('fitznet.org', blocked)).not.toThrow();
  });
});
