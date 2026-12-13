import React from 'react';
import { NODE_TYPES } from '../../constants/architecture';

/** Small line icons, one per kind of system. Decorative: the label carries the meaning. */
const PATHS = {
  visitors: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
      <path d="M16 5.5a3 3 0 010 5.6M18 14.5c1.4.7 2.3 2.2 2.6 4.5" />
    </>
  ),
  [NODE_TYPES.FRONTEND]: (
    <>
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M3 8h18M9 21h6M12 17v4" />
    </>
  ),
  [NODE_TYPES.API_SERVER]: (
    <>
      <rect x="4" y="3.5" width="16" height="7" rx="1.5" />
      <rect x="4" y="13.5" width="16" height="7" rx="1.5" />
      <path d="M8 7h.01M8 17h.01M12 7h4M12 17h4" />
    </>
  ),
  [NODE_TYPES.BELL_RELAY]: (
    <>
      <path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z" />
      <path d="M10 20.5a2 2 0 004 0" />
    </>
  ),
  [NODE_TYPES.FIRMWARE]: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <path d="M9 2.5v3.5M15 2.5v3.5M9 18v3.5M15 18v3.5M2.5 9H6M2.5 15H6M18 9h3.5M18 15h3.5" />
      <circle cx="12" cy="12" r="2.2" />
    </>
  ),
  [NODE_TYPES.BOT]: (
    <>
      <rect x="4.5" y="8" width="15" height="11" rx="3" />
      <path d="M12 8V4.5M9.5 13h.01M14.5 13h.01M9.5 16.2h5" />
      <circle cx="12" cy="3.5" r="1" />
    </>
  ),
  [NODE_TYPES.DATABASE]: (
    <>
      <ellipse cx="12" cy="5.5" rx="7" ry="2.5" />
      <path d="M5 5.5v13c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-13M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" />
    </>
  ),
  [NODE_TYPES.AI_NODES]: (
    <>
      <rect x="2.5" y="7" width="19" height="10" rx="2" />
      <circle cx="8.5" cy="12" r="2.5" />
      <circle cx="15.5" cy="12" r="2.5" />
      <path d="M6 17v3M18 17v3" />
    </>
  ),
  [NODE_TYPES.EXTERNAL]: (
    <>
      <path d="M7 18a4.5 4.5 0 01-.5-9 6 6 0 0111.4 1.5A3.8 3.8 0 0117.5 18z" />
    </>
  ),
  [NODE_TYPES.PROXMOX_HOST]: (
    <>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <path d="M6 10h4M6 14h4M14 10h.01M17 10h.01M14 14h.01M17 14h.01" />
    </>
  ),
  [NODE_TYPES.RASPBERRY_PI]: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M6 8h8M17 8.5v7M7 13h4v3H7z" />
    </>
  ),
  [NODE_TYPES.VM]: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" strokeDasharray="3 2.5" />
      <rect x="7.5" y="8.5" width="9" height="7" rx="1" />
    </>
  ),
};

export default function NodeGlyph({ type, className = '' }) {
  return (
    <svg
      className={`node-glyph ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[type] ?? PATHS[NODE_TYPES.EXTERNAL]}
    </svg>
  );
}
