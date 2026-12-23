import React, { useId, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { generateEnrollmentToken } from '../services/nodeService';
import '../css/EnrollmentTokenPanel.css';

export default function EnrollmentTokenPanel() {
  const { token: authToken, isAuthenticated } = useAuth();
  const [label, setLabel] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const labelId = useId();

  const authed = isAuthenticated();

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setCopied(false);
    try {
      const res = await generateEnrollmentToken(authToken, label.trim() || undefined);
      setResult(res);
    } catch (err) {
      setError(err.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.token) return;
    try {
      await navigator.clipboard.writeText(result.token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable — the token is still selectable in the table.
    }
  };

  if (!authed) {
    return (
      <section className="ui-card enrollment-token-panel">
        <header className="ui-card__header">
          <h2 className="ui-card__title">Enroll a new AI node</h2>
        </header>
        <div className="ui-card__body">
          <p className="ui-hint enrollment-token-panel__hint">
            <a href="/login">Log in</a> to generate a one-time enrollment token for a new node.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="ui-card enrollment-token-panel">
      <header className="ui-card__header">
        <h2 className="ui-card__title">Enroll a new AI node</h2>
      </header>

      <div className="ui-card__body ui-stack">
        <div className="enrollment-token-panel__controls">
          <div className="ui-field enrollment-token-panel__field">
            <label className="ui-label" htmlFor={labelId}>Node label</label>
            <input
              id={labelId}
              className="ui-input"
              type="text"
              placeholder="Optional, e.g. brother-pc"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              maxLength={64}
            />
          </div>
          <button className="ui-btn ui-btn--primary" onClick={handleGenerate} disabled={loading}>
            {loading ? 'Generating…' : 'Generate Enrollment Token'}
          </button>
        </div>

        {error && (
          <div role="alert" className="ui-alert ui-alert--danger enrollment-token-panel__error">
            {error}
          </div>
        )}

        {result && (
          <div className="enrollment-token-panel__result">
            <table className="ui-table enrollment-token-panel__table">
              <thead>
                <tr>
                  <th scope="col">Token</th>
                  <th scope="col">State</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <code className="enrollment-token-panel__token">{result.token}</code>
                  </td>
                  <td>
                    <span className="ui-badge ui-badge--success">Valid once</span>
                  </td>
                </tr>
              </tbody>
            </table>
            <div className="enrollment-token-panel__footer">
              <p className="ui-hint enrollment-token-panel__expiry">
                Expires at {new Date(result.expiresAt).toLocaleTimeString()} — valid once, for 30 minutes.
              </p>
              <button className="ui-btn ui-btn--sm ui-btn--secondary" onClick={handleCopy}>
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
