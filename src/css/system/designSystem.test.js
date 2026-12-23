// Guard rails for the Fitz-Net design system. Plain Node file reads, no DOM.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SYSTEM_DIR = dirname(fileURLToPath(import.meta.url));
const CSS_DIR = join(SYSTEM_DIR, '..');
const REPO_ROOT = join(CSS_DIR, '..', '..');

const FITZNET_SCOPE = /data-site=(['"])fitznet\1/;

// Custom properties that components use without defining globally (set by the page or as a
// fallback-able hook). Anything else referenced with var() must be defined in tokens.css or in
// base.css / components.css themselves.
const EXTERNAL_HOOKS = ['tap-target', 'safe-left', 'safe-right', 'stack-gap', 'cluster-gap', 'grid-gap', 'grid-min'];

// Fitz-only stylesheets that have been (or are being) migrated to tokens and ui-* classes.
// Christmas Tree and AI CSS are deliberately excluded.
const MIGRATED_STYLESHEETS = [
  'src/css/Login.css',
  'src/css/StatusDashboard.css',
  'src/css/StatusVerdict.css',
  'src/css/ImpactMap.css',
  'src/css/AiFleet.css',
  'src/css/LiveBoard.css',
  'src/css/MarkdownToolbar.css',
  'src/css/WebSocketButton.css',
  'src/css/AdminUsers.css',
  'src/css/EnrollmentTokenPanel.css',
  'src/css/Joenet.css',
  'src/css/MarinePark.css',
  'src/css/dev/Styleguide.css',
];

const CONTENT_COLOUR_MARKER = '/* content-colour */';
const ALLOWED_HEX = new Set(['#fff', '#ffffff']);
const HEX_COLOUR = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![0-9a-zA-Z_-])/g;
const FUNCTIONAL_COLOUR = /\b(?:rgb|rgba|hsl|hsla)\s*\(/gi;

function readCss(absolutePath) {
  return readFileSync(absolutePath, 'utf8');
}

function repoRelative(absolutePath) {
  return relative(REPO_ROOT, absolutePath).split(sep).join('/');
}

/** Blank out block comments but keep their newlines, so line numbers stay correct. */
function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ''));
}

function lineNumberAt(text, index) {
  return text.slice(0, index).split('\n').length;
}

/** Custom property names defined (`--name:`) anywhere in a stylesheet. */
function definedCustomProperties(css) {
  return new Set([...stripComments(css).matchAll(/--([\w-]+)\s*:/g)].map((m) => m[1]));
}

/** Split a selector list on commas that are not inside parentheses (e.g. `:not(a, b)`). */
function splitSelectorList(text) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const ch of text) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

/**
 * Walk a stripped stylesheet and return every style rule's selector list with its start index.
 * Rules inside @keyframes (from / to / percentages) are skipped; at-rules such as @media are
 * containers and their nested rules are checked.
 */
function styleRules(css) {
  const rules = [];
  const stack = [];
  let prelude = '';
  let preludeStart = 0;

  for (let i = 0; i < css.length; i += 1) {
    const ch = css[i];
    if (ch === '{') {
      const text = prelude.trim();
      if (text.startsWith('@')) {
        stack.push(/^@keyframes\b/i.test(text) ? 'keyframes' : 'container');
      } else {
        if (!stack.includes('keyframes')) rules.push({ text, index: preludeStart });
        stack.push('rule');
      }
      prelude = '';
    } else if (ch === '}') {
      stack.pop();
      prelude = '';
    } else if (ch === ';') {
      prelude = '';
    } else {
      if (prelude.trim() === '' && !/\s/.test(ch)) preludeStart = i;
      prelude += ch;
    }
  }
  return rules;
}

function colourOffenders(absolutePath) {
  const raw = readCss(absolutePath);
  const rawLines = raw.split('\n');
  const strippedLines = stripComments(raw).split('\n');
  const offenders = [];

  strippedLines.forEach((line, i) => {
    // The marker is written in a comment on the same line, so check the raw line.
    if (rawLines[i].includes(CONTENT_COLOUR_MARKER)) return;

    const hexMatches = [...line.matchAll(HEX_COLOUR)].map((m) => m[0].toLowerCase());
    const badHex = hexMatches.filter((hex) => !ALLOWED_HEX.has(hex));
    const functional = [...line.matchAll(FUNCTIONAL_COLOUR)].map((m) => m[0].trim());

    if (badHex.length > 0 || functional.length > 0) {
      const found = [...badHex, ...functional].join(', ');
      offenders.push(`${repoRelative(absolutePath)}:${i + 1} raw colour (${found}): ${line.trim()}`);
    }
  });
  return offenders;
}

describe('design system guard: tokens and shared classes', () => {
  const tokensCss = readCss(join(SYSTEM_DIR, 'tokens.css'));
  const baseCss = readCss(join(SYSTEM_DIR, 'base.css'));
  const componentsCss = readCss(join(SYSTEM_DIR, 'components.css'));

  it('should define every var() used in base.css and components.css', () => {
    const known = definedCustomProperties(tokensCss);
    definedCustomProperties(baseCss).forEach((name) => known.add(name));
    definedCustomProperties(componentsCss).forEach((name) => known.add(name));
    EXTERNAL_HOOKS.forEach((name) => known.add(name));

    const missing = [];
    [['base.css', baseCss], ['components.css', componentsCss]].forEach(([file, css]) => {
      const stripped = stripComments(css);
      for (const match of stripped.matchAll(/var\(\s*--([\w-]+)/g)) {
        if (!known.has(match[1])) {
          missing.push(`${file}:${lineNumberAt(stripped, match.index)} uses undefined --${match[1]}`);
        }
      }
    });

    expect(missing).toEqual([]);
  });

  it('should scope every selector in base.css and components.css to Fitz-Net', () => {
    const unscoped = [];
    [['base.css', baseCss], ['components.css', componentsCss]].forEach(([file, css]) => {
      const stripped = stripComments(css);
      for (const rule of styleRules(stripped)) {
        for (const selector of splitSelectorList(rule.text)) {
          if (!FITZNET_SCOPE.test(selector)) {
            unscoped.push(`${file}:${lineNumberAt(stripped, rule.index)} not scoped to fitznet: ${selector}`);
          }
        }
      }
    });

    expect(unscoped).toEqual([]);
  });
});

describe('design system guard: no raw colours in migrated Fitz-only stylesheets', () => {
  it('should list only stylesheets that exist', () => {
    const missing = MIGRATED_STYLESHEETS
      .map((file) => join(REPO_ROOT, file))
      .filter((absolutePath) => !existsSync(absolutePath))
      .map(repoRelative);

    expect(missing).toEqual([]);
  });

  it('should use tokens instead of hex, rgb, hsl or named colour literals', () => {
    const offenders = MIGRATED_STYLESHEETS
      .map((file) => join(REPO_ROOT, file))
      .filter((absolutePath) => existsSync(absolutePath))
      .flatMap(colourOffenders);

    expect(offenders).toEqual([]);
  });
});
