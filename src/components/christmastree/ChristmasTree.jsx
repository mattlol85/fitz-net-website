import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { getTree, getTreeStatus, unlinkHubspace } from '../../services/christmasTreeApi';
import HubspaceLink from './HubspaceLink';
import TreePicker from './TreePicker';
import TreeControls from './TreeControls';
import '../../css/christmastree/ChristmasTree.css';

/**
 * /christmas-tree (needs CHRISTMAS_TREE; ADMIN passes): full control of the HubSpace Christmas
 * tree. Until it's set up, admins link the HubSpace account and pick the tree (scan the QR code by
 * its power cord); everyone else sees that it isn't ready yet.
 */
export default function ChristmasTree() {
  const { token } = useAuth();
  const [status, setStatus] = useState(null);
  const [tree, setTree] = useState(null);
  const [error, setError] = useState('');
  const [picking, setPicking] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const loadSeq = useRef(0);

  /** Reads the status and, once it's set up, the tree. Only the latest of overlapping loads lands. */
  const loadStatus = useCallback(
    async (signal) => {
      const seq = ++loadSeq.current;
      const stale = () => signal?.aborted || seq !== loadSeq.current;
      setError('');
      try {
        const next = await getTreeStatus(token, { signal });
        if (stale()) return;
        setStatus(next);
        if (next.linked && next.deviceId) {
          const t = await getTree(token, { signal });
          if (!stale()) setTree(t);
        } else {
          setTree(null);
        }
      } catch (err) {
        if (!stale()) setError(err.message || 'Could not reach the tree.');
      }
    },
    [token]
  );

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    loadStatus(controller.signal);
    return () => controller.abort();
  }, [token, loadStatus]);

  const onStatus = (next) => {
    setPicking(false);
    setStatus(next);
    setTree(null);
    if (next.linked && next.deviceId) loadStatus();
  };

  const unlink = async () => {
    setUnlinking(true);
    try {
      onStatus(await unlinkHubspace(token));
    } catch (err) {
      setError(err.message || 'Could not unlink HubSpace.');
    } finally {
      setUnlinking(false);
    }
  };

  const canManage = Boolean(status?.canManage);
  const ready = status?.linked && status?.deviceId;

  let body;
  if (!status && !error) {
    body = <p className="ct-muted">Checking on the tree…</p>;
  } else if (!status) {
    body = null;
  } else if (!status.linked) {
    body = canManage ? (
      <HubspaceLink token={token} status={status} onStatus={onStatus} />
    ) : (
      <NotReady text="The tree isn’t connected to HubSpace yet. An admin needs to link it." />
    );
  } else if (!status.deviceId || picking) {
    body = canManage ? (
      <TreePicker
        token={token}
        currentDeviceId={status.deviceId}
        onStatus={onStatus}
        onCancel={status.deviceId ? () => setPicking(false) : undefined}
      />
    ) : (
      <NotReady text="An admin still needs to choose which HubSpace device is the tree." />
    );
  } else if (!tree) {
    body = error ? null : <p className="ct-muted">Waking up the tree…</p>;
  } else {
    body = <TreeControls key={tree.device?.id} token={token} tree={tree} onNotReady={() => loadStatus()} />;
  }

  const subtitle = ready
    ? 'Power, colour, effects and every function the tree reports.'
    : status?.message || 'Connect the HubSpace account to control the tree.';

  return (
    <div className="ui-page christmas-tree">
      <div className="ui-page-header christmas-tree__header">
        <div>
          <p className="ui-eyebrow">Home</p>
          <h1 className="ui-page-header__title">
            <span aria-hidden="true">🎄 </span>Christmas Tree
          </h1>
          <p className="ui-page-header__subtitle">{subtitle}</p>
        </div>
        {token && (
          <div className="ui-page-header__actions">
            <button type="button" className="ui-btn ui-btn--secondary" onClick={() => loadStatus()}>
              Refresh
            </button>
          </div>
        )}
      </div>
      {error && (
        <div className="ui-alert ui-alert--danger ct-alert ct-error-card" role="alert">
          <p>{error}</p>
          <button type="button" className="ui-btn ui-btn--secondary ui-btn--sm" onClick={() => loadStatus()}>
            Try again
          </button>
        </div>
      )}
      {body}
      {canManage && status?.linked && !picking && (
        <details className="ui-card ct-panel ct-details ct-settings">
          <summary>
            <h3>Tree settings</h3>
            <span className="ct-muted ct-small">admins only</span>
          </summary>
          <p className="ct-small">
            HubSpace account: <strong>{status.hubspaceUsername}</strong>
            {status.deviceName && (
              <>
                {' '}
                · Tree: <strong>{status.deviceName}</strong>
              </>
            )}
          </p>
          <div className="ct-actions">
            {status.deviceId && (
              <button type="button" className="ui-btn ui-btn--secondary" onClick={() => setPicking(true)}>
                Choose a different device
              </button>
            )}
            <button type="button" className="ui-btn ui-btn--danger" onClick={unlink} disabled={unlinking}>
              {unlinking ? 'Unlinking…' : 'Unlink HubSpace'}
            </button>
          </div>
        </details>
      )}
    </div>
  );
}

function NotReady({ text }) {
  return (
    <div className="ui-card ct-panel ct-not-ready">
      <p>{text}</p>
    </div>
  );
}
