import React, { useEffect, useMemo, useState } from 'react';
import { listHubspaceDevices, selectTreeDevice } from '../../services/christmasTreeApi';
import { pretty, rankDevices } from './treeModel';
import QrScanner from './QrScanner';

/**
 * ADMIN only: choose which HubSpace device is the tree. Scan (or type) the QR code by the tree's
 * power cord and the matching device is highlighted; a single match can be chosen in one tap.
 */
export default function TreePicker({ token, currentDeviceId, onStatus, onCancel }) {
  const [devices, setDevices] = useState(null);
  const [error, setError] = useState('');
  const [qr, setQr] = useState('');
  const [scanning, setScanning] = useState(false);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    listHubspaceDevices(token, { signal: controller.signal }).then(
      (data) => !controller.signal.aborted && setDevices(data.devices || []),
      (err) => !controller.signal.aborted && setError(err.message || 'Could not load the HubSpace devices.')
    );
    return () => controller.abort();
  }, [token]);

  const ranked = useMemo(() => rankDevices(devices || [], qr), [devices, qr]);
  const matches = ranked.filter((r) => r.match);

  const choose = async (device) => {
    setBusyId(device.id);
    setError('');
    try {
      onStatus(await selectTreeDevice(token, device.id));
    } catch (err) {
      setError(err.message || 'Could not choose that device.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="ui-card ct-panel ct-picker" aria-labelledby="ct-picker-title">
      <h2 id="ct-picker-title">Find the tree</h2>
      <p className="ct-muted">
        Scan the QR code by the tree’s power cord, or type what’s printed under it. You can also just pick the tree from the
        list.
      </p>

      {scanning ? (
        <QrScanner
          onResult={(text) => {
            setScanning(false);
            setQr(text);
          }}
          onClose={() => setScanning(false)}
        />
      ) : (
        <div className="ct-qr-row">
          <button type="button" className="ui-btn ui-btn--primary" onClick={() => setScanning(true)}>
            Scan QR code
          </button>
          <label className="ui-field ct-field--grow">
            <span className="ui-visually-hidden">QR code identifier</span>
            <input
              className="ui-input"
              value={qr}
              onChange={(e) => setQr(e.target.value)}
              placeholder="or type the identifier"
              spellCheck="false"
              autoCapitalize="off"
              autoCorrect="off"
            />
          </label>
        </div>
      )}

      {qr && (
        <p className="ct-qr-result" role="status">
          {matches.length
            ? `Matches “${matches[0].device.name}”.`
            : 'No device on this HubSpace account has that identifier. If the tree isn’t set up yet, add it in the HubSpace app first.'}
        </p>
      )}
      {error && (
        <p className="ui-alert ui-alert--danger ct-alert" role="alert">
          {error}
        </p>
      )}

      {devices === null && !error && <p className="ct-muted">Loading the HubSpace devices…</p>}
      {devices?.length === 0 && <p className="ct-muted">This HubSpace account has no devices yet. Add the tree in the HubSpace app.</p>}

      <ul className="ct-devices">
        {ranked.map(({ device, match, tree }) => (
          <li key={device.id}>
            <button
              type="button"
              className={`ct-device${match ? ' is-match' : ''}${device.id === currentDeviceId ? ' is-current' : ''}`}
              onClick={() => choose(device)}
              disabled={busyId !== null}
              aria-label={`Use ${device.name} as the tree`}
            >
              <span className="ct-device__name">
                {tree ? '🎄 ' : ''}
                {device.name}
              </span>
              <span className="ct-muted ct-small">
                {[device.manufacturer, device.model].filter(Boolean).join(' · ') || pretty(device.deviceClass)}
              </span>
              <span className="ct-device__id">{device.deviceId || device.id}</span>
              <span className="ct-device__tags">
                {match && <span className="ui-badge ct-tag ct-tag--match">QR match</span>}
                {device.id === currentDeviceId && <span className="ui-badge">Current tree</span>}
                {busyId === device.id && <span className="ui-badge">Saving…</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {onCancel && (
        <div className="ct-actions">
          <button type="button" className="ui-btn ui-btn--ghost" onClick={onCancel}>
            Back to the tree
          </button>
        </div>
      )}
    </section>
  );
}
