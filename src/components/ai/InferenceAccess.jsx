import React, { useEffect, useState } from 'react';
import { createInferenceKey, getInferenceAccess, revokeInferenceKey, setCommunityAccess } from '../../services/aiChatApi';
import Dialog from './Dialog';
import { CopyIcon, RefreshIcon } from './icons';
import '../../css/ai/access.css';

function SetupGuide() {
  return (
    <details className="ai-access__guide">
      <summary>Connect VS Code Copilot</summary>
      <ol>
        <li>Run <strong>Chat: Manage Language Models</strong>, choose Add Models, then Custom Endpoint.</li>
        <li>Name the group Fitz-Net. Enter the key at the API key prompt. Choose Chat Completions.</li>
        <li>Set the URL to <code>https://ai.fitznet.org/v1/chat/completions</code>.</li>
        <li>Use <code>fitz-auto</code> for chat or <code>fitz-agent</code> for tools when available.
          Allow 6,144 input and 2,048 output tokens. Enable tool calling only for <code>fitz-agent</code>.</li>
      </ol>
      <p>Other OpenAI-compatible clients send the key as <code>Authorization: Bearer &lt;key&gt;</code>.</p>
      <a href="https://code.visualstudio.com/docs/agent-customization/model-providers" target="_blank" rel="noreferrer">
        VS Code model provider guide
      </a>
    </details>
  );
}

function NewSecret({ secret, onDismiss }) {
  const [copy, setCopy] = useState('');
  async function copySecret() {
    try {
      await navigator.clipboard.writeText(secret);
      setCopy('Copied');
    } catch {
      setCopy('Select the key and copy it manually.');
    }
  }

  return (
    <div className="ai-access__secret">
      <strong>Save this key now</strong>
      <p>This is the only time you can see it. Keep it out of code, chat and shared settings.</p>
      <code dir="ltr">{secret}</code>
      <div className="ai-access__row">
        <button type="button" className="ai-chat__button ai-chat__button--primary" onClick={copySecret}>
          <CopyIcon size={14} /> Copy key
        </button>
        <span role="status">{copy}</span>
        <button type="button" className="ai-chat__button" onClick={onDismiss}>Hide key</button>
      </div>
    </div>
  );
}

function KeyList({ keys, busy, onRevoke }) {
  const [confirm, setConfirm] = useState(null);
  if (!keys.length) return <p>No API keys yet. Create one for each app or device.</p>;
  return (
    <ul className="ai-access__keys">
      {keys.map((entry) => (
        <li className="ai-access__row" key={entry.id}>
          <div className="ai-access__label">
            <strong>{entry.name}</strong>
            <p>Created {new Date(entry.createdAt).toLocaleDateString()} · {entry.scopes.join(', ')}</p>
          </div>
          {entry.revokedAt ? (
            <span>Revoked {new Date(entry.revokedAt).toLocaleDateString()}</span>
          ) : confirm === entry.id ? (
            <>
              <button type="button" className="ai-chat__button" disabled={busy} onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button type="button" className="ai-chat__button ai-chat__button--danger" disabled={busy}
                onClick={() => onRevoke(entry.id)}>
                Confirm revocation
              </button>
            </>
          ) : (
            <button type="button" className="ai-chat__button" aria-label={`Revoke ${entry.name}`}
              disabled={busy} onClick={() => setConfirm(entry.id)}>
              Revoke
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function InferenceAccess({ token, onClose }) {
  const [access, setAccess] = useState(null);
  const [name, setName] = useState('');
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    setError('');
    getInferenceAccess(token, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setAccess(data);
        setCreated((current) =>
          current && data.keys.some((entry) => entry.id === current.id && !entry.revokedAt) ? current : null
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not load your API access. Try refreshing.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [token, reload]);

  async function mutate(action, failure) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  function create(event) {
    event.preventDefault();
    if (!name.trim() || busy) return;
    mutate(async () => {
      const { key, secret } = await createInferenceKey(token, name.trim());
      setCreated({ id: key.id, secret });
      setAccess((prev) => ({ ...prev, keys: [key, ...prev.keys] }));
      setName('');
    }, 'Could not create a key. Refresh the list before retrying.');
  }

  function revoke(id) {
    mutate(async () => {
      setAccess(await revokeInferenceKey(token, id));
      if (created?.id === id) setCreated(null);
    }, 'Could not revoke the key. Refresh the list to check its status.');
  }

  function updateConsent(enabled) {
    mutate(async () => {
      setAccess(await setCommunityAccess(token, enabled));
    }, 'Could not save your privacy setting. Refresh to check it.');
  }

  return (
    <Dialog label="API keys, usage & privacy" className="ai-chat__dialog--wide ai-access" onClose={onClose} showClose>
      <div className="ai-chat__dialog-head">
        <h2 className="ai-chat__dialog-title">API keys, usage &amp; privacy</h2>
        <button type="button" className="ai-chat__icon-button" aria-label="Refresh access" disabled={busy}
          onClick={() => setReload((n) => n + 1)}>
          <RefreshIcon size={16} />
        </button>
      </div>
      {busy && !access && <p role="status">Loading your API access…</p>}
      {error && <div className="ai-chat__error ui-alert ui-alert--danger" role="alert">{error}</div>}
      {access && (
        <>
          <section>
            <div className="ai-access__row">
              <h3>Requests today</h3>
              <strong>{access.usedRequests} / {access.dailyLimit}</strong>
            </div>
            <progress aria-label="Requests today" value={access.usedRequests} max={access.dailyLimit || 1} />
            <p>Resets {new Date(access.resetsAt).toLocaleString()}</p>
          </section>
          <section>
            <h3>Worker pools</h3>
            <p>Allowed pools · {access.poolIds.join(', ') || 'None'}</p>
            <label className="ai-access__consent">
              <input type="checkbox" checked={access.communityOptIn} disabled={busy}
                aria-describedby="worker-warning" onChange={(e) => updateConsent(e.target.checked)} />
              Allow community workers
            </label>
            <p id="worker-warning">Worker operators may see prompts and source code. Only send data you can share with them.</p>
          </section>
          <section>
            <h3>Personal API keys</h3>
            {created ? (
              <NewSecret secret={created.secret} onDismiss={() => setCreated(null)} />
            ) : (
              <form className="ai-access__row" onSubmit={create}>
                <div className="ai-chat__field ai-access__label">
                  <label htmlFor="key-name">Key name</label>
                  <input id="key-name" className="ui-input" type="text" value={name} maxLength={64} autoComplete="off"
                    placeholder="e.g. VS Code on laptop" disabled={busy} onChange={(e) => setName(e.target.value)} />
                </div>
                <button className="ai-chat__button ai-chat__button--primary" disabled={busy || !name.trim()}>
                  Create key
                </button>
              </form>
            )}
            <KeyList keys={access.keys} busy={busy} onRevoke={revoke} />
          </section>
          <SetupGuide />
        </>
      )}
    </Dialog>
  );
}
