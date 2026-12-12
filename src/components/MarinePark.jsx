import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { MARINE_PARK_URL } from '../constants';
import '../css/MarinePark.css';

/**
 * Where the game page lives. Same-origin builds fetch `/api/user/me` with the HttpOnly
 * session cookie instead of passing `?name=` in the URL.
 */
export function buildGameUrl(base, origin = window.location.origin) {
  return new URL(base, origin).toString();
}

/**
 * Checks the game is installed before framing it. A same-origin path that isn't there would
 * otherwise come back as this site's own index.html (SPA fallback) and nest Fitz-Net in itself.
 * Cross-origin builds can't be probed without CORS, so those are framed as-is.
 */
async function probeGame(url) {
  if (url.origin !== window.location.origin) return true;
  try {
    const res = await fetch(url.toString(), { cache: 'no-store' });
    if (!res.ok) return false;
    const html = await res.text();
    return html.includes('unity-canvas');
  } catch {
    return false;
  }
}

function MarinePark() {
  const { user } = useAuth();
  const username = user?.username ?? '';
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    let cancelled = false;
    probeGame(new URL(MARINE_PARK_URL, window.location.origin)).then((ok) => {
      if (!cancelled) setStatus(ok ? 'ready' : 'missing');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (status === 'checking') {
    return (
      <div className="marine-park marine-park--message" role="status">
        <p>Loading Marine Park&hellip;</p>
      </div>
    );
  }

  if (status === 'missing') {
    return (
      <div className="marine-park marine-park--message">
        <h1 className="marine-park__title">Marine Park</h1>
        <p>The game isn&rsquo;t installed on this server yet. Check back soon.</p>
      </div>
    );
  }

  return (
    <div className="marine-park marine-park--playing">
      <iframe
        // Remount when the signed-in user changes so the game re-fetches /api/user/me.
        key={username}
        className="marine-park__frame"
        src={buildGameUrl(MARINE_PARK_URL)}
        title="Marine Park"
        // clipboard-write: the online host's Copy button puts the join code on the clipboard.
        allow="fullscreen; autoplay; gamepad; clipboard-write; screen-wake-lock"
        allowFullScreen
      />
    </div>
  );
}

export default MarinePark;
