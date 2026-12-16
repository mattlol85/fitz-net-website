import React from 'react';

/** Bulb positions along nine garland rows of a 100 x 150 tree. */
const BULBS = (() => {
  const pts = [];
  for (let i = 0; i < 9; i += 1) {
    const y = 26 + i * 12.5;
    const half = 6 + i * 4.6;
    const count = 2 + i;
    for (let j = 0; j < count; j += 1) {
      const x = 50 - half + (2 * half * (j + 0.5)) / count + (i % 2 ? 1.5 : -1.5);
      pts.push([x, y + Math.sin(j * 1.7 + i) * 1.6]);
    }
  }
  return pts;
})();

/**
 * A drawing of the tree that mirrors its state: bulb colours, brightness, and a twinkle (or a
 * rainbow cycle) whose speed follows the effect speed. `preview` comes from treeModel.previewOf.
 */
export default function TreePreview({ preview }) {
  const { on, brightness, colors, animated, rainbow, speed } = preview;
  const opacity = on ? 0.35 + 0.65 * (Math.max(0, Math.min(100, brightness)) / 100) : 1;
  const classes = ['tree-preview', on && 'is-on', on && animated && 'is-animated', on && rainbow && 'is-rainbow']
    .filter(Boolean)
    .join(' ');
  return (
    <svg
      className={classes}
      viewBox="0 0 100 150"
      style={{ '--tree-speed': speed.toFixed(2) }}
      role="img"
      aria-label={on ? 'Preview: the tree is on' : 'Preview: the tree is off'}
    >
      <defs>
        <filter id="tree-glow" x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="tree-needles" x1="0" x2="1">
          <stop offset="0" stopColor="#0f4a2c" />
          <stop offset=".5" stopColor="#1b6b40" />
          <stop offset="1" stopColor="#0c3d24" />
        </linearGradient>
      </defs>
      <rect x="44" y="132" width="12" height="13" rx="1.5" fill="#5b3a22" />
      <path
        d="M50 12 L66 44 H58 L76 76 H66 L86 110 H74 L94 136 H6 L26 110 H14 L34 76 H24 L42 44 H34 Z"
        fill="url(#tree-needles)"
        stroke="#0a2e1b"
        strokeWidth=".8"
        strokeLinejoin="round"
      />
      {BULBS.map(([x, y], i) => (
        <circle
          // Bulbs never reorder; the index is their identity.
          key={i}
          className="tree-preview__bulb"
          cx={x.toFixed(1)}
          cy={y.toFixed(1)}
          r="2.6"
          fill={on ? colors[i % colors.length] : '#3a4440'}
          style={{ opacity, '--bulb-delay': `${((i * 0.37) % 1.6).toFixed(2)}s` }}
        />
      ))}
      <path
        d="M50 2 l2.6 5.4 5.9.8-4.3 4.1 1 5.9L50 15.4l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"
        fill={on ? '#ffd54a' : '#55604f'}
        filter={on ? 'url(#tree-glow)' : undefined}
      />
    </svg>
  );
}
