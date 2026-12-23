import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { usePosture } from '../contexts/DevicePostureContext';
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
  const { isTabletop } = usePosture();
  const username = user?.username ?? '';
  const [status, setStatus] = useState('checking');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [checkNonce, setCheckNonce] = useState(0);
  const frameRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    probeGame(new URL(MARINE_PARK_URL, window.location.origin)).then((ok) => {
      if (!cancelled) setStatus(ok ? 'ready' : 'missing');
    });
    return () => {
      cancelled = true;
    };
  }, [checkNonce]);

  const checkAgain = () => {
    setStatus('checking');
    setCheckNonce((n) => n + 1);
  };

  if (status === 'checking') {
    return (
      <div className="marine-park marine-park--message" role="status">
        <div className="marine-park__loading">
          <span className="ui-skeleton marine-park__skeleton" aria-hidden="true" />
          <span className="ui-skeleton marine-park__skeleton marine-park__skeleton--short" aria-hidden="true" />
          <p>Loading Marine Park&hellip;</p>
        </div>
      </div>
    );
  }

  if (status === 'missing') {
    return (
      <div className="marine-park marine-park--message">
        <div className="ui-empty marine-park__empty">
          <h1 className="marine-park__title">Marine Park</h1>
          <p>The game isn&rsquo;t installed on this server yet. Check back soon.</p>
          <button type="button" className="ui-btn ui-btn--secondary" onClick={checkAgain}>
            Check again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="marine-park marine-park--playing">
      <iframe
        // Remount when the signed-in user changes so the game re-fetches /api/user/me.
        key={`${username}-${reloadNonce}`}
        ref={frameRef}
        className="marine-park__frame"
        src={buildGameUrl(MARINE_PARK_URL)}
        title="Marine Park"
        // clipboard-write: the online host's Copy button puts the join code on the clipboard.
        allow="fullscreen; autoplay; gamepad; clipboard-write; screen-wake-lock"
        allowFullScreen
      />
      {isTabletop && (
        <div className="marine-park__companion" role="region" aria-label="Marine Park companion controls">
          <div className="marine-park__companion-info">
            <span className="marine-park__companion-title">Marine Park</span>
            {username && <span className="ui-badge">Player: {username}</span>}
          </div>
          <div className="marine-park__companion-actions">
            <button
              type="button"
              className="ui-btn ui-btn--secondary"
              onClick={() => frameRef.current?.requestFullscreen?.()}
            >
              Fullscreen
            </button>
            <button type="button" className="ui-btn ui-btn--secondary" onClick={() => setReloadNonce((n) => n + 1)}>
              Reload
            </button>
            <Link to="/" className="ui-btn ui-btn--ghost">
              Back to Home
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default MarinePark;
