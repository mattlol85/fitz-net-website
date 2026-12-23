import { getSite } from './site';

/** The theme to start in. A stored choice wins; otherwise Fitz-Net follows the OS and Lori-Net starts light. */
export function getInitialTheme(site = getSite()) {
  const stored = localStorage.getItem('theme');
  if (stored) return stored;
  const prefersDark = site.id === 'fitznet' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return prefersDark ? 'dark' : 'light';
}

/** Point the CSS tokens at the theme and keep the browser chrome (address bar, task switcher) in sync. */
export function applyThemeToDocument(theme, site = getSite(), doc = document) {
  doc.documentElement.setAttribute('data-theme', theme);
  doc
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', site.themeColor[theme === 'dark' ? 'dark' : 'light']);
}
