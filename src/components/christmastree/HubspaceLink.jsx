import React, { useState } from 'react';
import { loginToHubspace, submitHubspaceCode } from '../../services/christmasTreeApi';

/**
 * ADMIN only: links the HubSpace account that owns the tree. Email and password go to the API,
 * which passes them to HubSpace once and keeps only HubSpace's refresh token. HubSpace usually
 * emails a one-time code; the second form takes it.
 */
export default function HubspaceLink({ token, status, onStatus }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [restart, setRestart] = useState(false);
  const waitingForCode = status?.codePending && !restart;

  const run = async (event, action) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      onStatus(await action());
      setRestart(false);
    } catch (err) {
      setError(err.message || 'HubSpace could not be reached.');
    } finally {
      setBusy(false);
    }
  };

  if (waitingForCode) {
    return (
      <form className="ui-card ct-panel ct-form" onSubmit={(e) => run(e, () => submitHubspaceCode(token, code.trim()))}>
        <div className="ct-form__intro">
          <h2>Enter the code from HubSpace</h2>
          <p className="ct-muted">HubSpace emailed a one-time code to the account’s address. It expires in a few minutes.</p>
        </div>
        <label className="ui-field">
          <span className="ui-label">Code</span>
          <input
            className="ui-input"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            maxLength={20}
          />
        </label>
        {error && (
          <p className="ui-alert ui-alert--danger ct-alert" role="alert">
            {error}
          </p>
        )}
        <div className="ct-actions">
          <button type="submit" className="ui-btn ui-btn--primary" disabled={busy || !code.trim()}>
            {busy ? 'Checking…' : 'Verify'}
          </button>
          <button type="button" className="ui-btn ui-btn--ghost" onClick={() => setRestart(true)}>
            Start over
          </button>
        </div>
      </form>
    );
  }

  return (
    <form
      className="ui-card ct-panel ct-form"
      onSubmit={(e) =>
        run(e, async () => {
          const next = await loginToHubspace(token, email.trim(), password);
          setPassword('');
          return next;
        })
      }
    >
      <div className="ct-form__intro">
        <h2>Link the HubSpace account</h2>
        <p className="ct-muted">
          Use the email and password from the HubSpace app, the account the tree was set up with. The password is sent to
          HubSpace once and never saved.
        </p>
      </div>
      <label className="ui-field">
        <span className="ui-label">HubSpace email</span>
        <input
          className="ui-input"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="off"
          required
          maxLength={254}
        />
      </label>
      <label className="ui-field">
        <span className="ui-label">HubSpace password</span>
        <input
          className="ui-input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="off"
          required
          maxLength={200}
        />
      </label>
      {error && (
        <p className="ui-alert ui-alert--danger ct-alert" role="alert">
          {error}
        </p>
      )}
      <div className="ct-actions">
        <button type="submit" className="ui-btn ui-btn--primary" disabled={busy || !email.trim() || !password}>
          {busy ? 'Logging in…' : 'Link account'}
        </button>
      </div>
    </form>
  );
}
