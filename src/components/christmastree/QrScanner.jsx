import React, { useCallback, useEffect, useRef, useState } from 'react';
import { decodeQr, decodeQrFromFile } from './qrDecode';

/** How often a live frame is checked for a code. */
const SCAN_INTERVAL_MS = 220;

/** Why the live camera can't start, in words a phone user can act on. */
export function cameraErrorMessage(err) {
  const name = err?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Camera access was blocked. Allow the camera for this site in your browser settings, or take a photo of the code instead.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'No camera was found. Take a photo of the code instead.';
  }
  if (name === 'NotReadableError') {
    return 'The camera is busy in another app. Close it and try again, or take a photo instead.';
  }
  return 'The live camera could not start here. Take a photo of the code instead.';
}

/**
 * Scans a QR code with the phone's back camera. Shows the live camera with a framing guide, a
 * torch button where the phone has one (the code sits by the power cord, often under the tree),
 * and always offers "Take a photo", which works even where live camera access is blocked (some
 * in-app browsers). Calls `onResult(text)` once with the first code it reads.
 */
export default function QrScanner({ onResult, onClose }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const doneRef = useRef(false);
  const [phase, setPhase] = useState('starting'); // starting | live | error
  const [error, setError] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [torch, setTorch] = useState({ supported: false, on: false });

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const finish = useCallback(
    (text) => {
      if (doneRef.current) return;
      doneRef.current = true;
      stop();
      onResult(text);
    },
    [onResult, stop]
  );

  useEffect(() => {
    let cancelled = false;
    let timer = null;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          window.isSecureContext === false
            ? 'The camera only works over HTTPS. Take a photo of the code instead.'
            : 'This browser can’t open the live camera. Take a photo of the code instead.'
        );
        setPhase('error');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        video.srcObject = stream;
        // iOS Safari needs playsInline + muted for an inline, autoplaying camera preview.
        await video.play().catch(() => {});
        const track = stream.getVideoTracks()[0];
        const caps = track?.getCapabilities?.() ?? {};
        setTorch({ supported: Boolean(caps.torch), on: false });
        setPhase('live');
        const tick = async () => {
          if (cancelled || doneRef.current) return;
          try {
            const text = await decodeQr(video, canvasRef.current);
            if (text) {
              finish(text);
              return;
            }
          } catch {
            // A frame that isn't ready yet; try the next one.
          }
          timer = setTimeout(tick, SCAN_INTERVAL_MS);
        };
        tick();
      } catch (err) {
        if (!cancelled) {
          setError(cameraErrorMessage(err));
          setPhase('error');
        }
      }
    }

    start();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      stop();
    };
  }, [finish, stop]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torch.on;
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] });
      setTorch((t) => ({ ...t, on: next }));
    } catch {
      setTorch({ supported: false, on: false });
    }
  };

  const onPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    setError('');
    try {
      const text = await decodeQrFromFile(file);
      if (text) finish(text);
      else setError('No QR code found in that photo. Get closer so the code fills most of the picture, and keep it in focus.');
    } catch (err) {
      setError(err.message || 'Could not read that photo.');
    } finally {
      setPhotoBusy(false);
    }
  };

  return (
    <div className="qr-scanner" role="dialog" aria-label="Scan the tree's QR code">
      <div className="qr-scanner__viewport" data-phase={phase}>
        <video ref={videoRef} className="qr-scanner__video" playsInline muted autoPlay aria-hidden="true" />
        {phase === 'live' && <div className="qr-scanner__guide" aria-hidden="true" />}
        {phase === 'starting' && <p className="qr-scanner__note">Opening the camera…</p>}
        <canvas ref={canvasRef} hidden />
      </div>
      <p className="qr-scanner__hint">
        {phase === 'live'
          ? 'Point the camera at the QR code by the tree’s power cord.'
          : 'You can also take a photo of the QR code.'}
      </p>
      {error && (
        <p className="christmas-tree__error" role="alert">
          {error}
        </p>
      )}
      <div className="qr-scanner__actions">
        <label className={`ct-button ct-button--secondary${photoBusy ? ' is-busy' : ''}`}>
          {photoBusy ? 'Reading photo…' : '📷 Take a photo'}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="visually-hidden"
            onChange={onPhoto}
            disabled={photoBusy}
            aria-label="Take a photo of the QR code"
          />
        </label>
        {torch.supported && (
          <button type="button" className="ct-button ct-button--secondary" aria-pressed={torch.on} onClick={toggleTorch}>
            {torch.on ? 'Light off' : '🔦 Light'}
          </button>
        )}
        <button
          type="button"
          className="ct-button ct-button--ghost"
          onClick={() => {
            stop();
            onClose();
          }}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
