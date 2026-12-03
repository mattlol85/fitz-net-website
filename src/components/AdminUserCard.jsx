import React from 'react';
import useCopy from '../hooks/useCopy';

function TemporaryPassword({ username, password, onDismiss }) {
  const [copied, copy] = useCopy();
  return (
    <div className="admin-temp-password" role="status">
      <p className="admin-temp-password-text">
        Temporary password for <strong>{username}</strong>. Share it with them; it is shown only once.
        They will be asked to choose a new password when they sign in.
      </p>
      <div className="admin-temp-password-row">
        <code className="admin-temp-password-value" aria-label={`Temporary password for ${username}`}>
          {password}
        </code>
        <button type="button" className="admin-btn secondary" onClick={() => copy(password)}>
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button type="button" className="admin-btn secondary" onClick={onDismiss}>
          Done
        </button>
      </div>
    </div>
  );
}

function AdminUserCard({
  user,
  draft,
  available,
  isSelf,
  dirty,
  onAdd,
  onRemove,
  onSave,
  onDiscard,
  resetArmed = false,
  temporaryPassword = null,
  onResetPassword,
  onCancelReset,
  onDismissTemporaryPassword,
}) {
  const descriptions = Object.fromEntries(available.map((p) => [p.name, p.description]));
  const granted = [...draft].sort();
  const addable = available.filter((p) => !draft.includes(p.name));

  return (
    <li className={`admin-user-card${dirty ? ' dirty' : ''}`}>
      <div className="admin-user-card-header">
        <h3 className="admin-user-name">{user.username}</h3>
        {isSelf && <span className="admin-badge">You</span>}
        {dirty && <span className="admin-badge unsaved">Unsaved changes</span>}
        {user.passwordChangeRequired && <span className="admin-badge reset">Password reset pending</span>}
        <span className="admin-user-count">{granted.length} granted</span>
      </div>

      <ul className="admin-chips" aria-label={`Permissions for ${user.username}`}>
        {granted.length === 0 && <li className="admin-chips-empty">No permissions</li>}
        {granted.map((name) => (
          <li
            key={name}
            className={`admin-chip${name === 'ADMIN' ? ' admin' : ''}`}
            title={descriptions[name] || undefined}
          >
            {name}
            {/* The API refuses self-demotion; mirror that in the UI. */}
            {!(isSelf && name === 'ADMIN') && (
              <button
                type="button"
                className="admin-chip-remove"
                aria-label={`Remove ${name} from ${user.username}`}
                onClick={() => onRemove(name)}
              >
                ×
              </button>
            )}
          </li>
        ))}
      </ul>

      <div className="admin-user-card-footer">
        <select
          className="admin-select"
          aria-label={`Add permission to ${user.username}`}
          value=""
          disabled={addable.length === 0}
          onChange={(e) => e.target.value && onAdd(e.target.value)}
        >
          <option value="">{addable.length === 0 ? 'All permissions granted' : '+ Add permission…'}</option>
          {addable.map((p) => (
            <option key={p.name} value={p.name}>
              {p.name}
            </option>
          ))}
        </select>
        <div className="admin-actions">
          {/* Resetting yourself would end your own session; use Edit Profile instead. */}
          {!isSelf && onResetPassword && (
            <>
              {resetArmed && (
                <button type="button" className="admin-btn secondary" onClick={onCancelReset}>
                  Cancel
                </button>
              )}
              <button
                type="button"
                className={`admin-btn danger${resetArmed ? ' armed' : ''}`}
                aria-label={resetArmed ? `Confirm password reset for ${user.username}` : `Reset password for ${user.username}`}
                onClick={onResetPassword}
              >
                {resetArmed ? 'Confirm reset' : 'Reset password'}
              </button>
            </>
          )}
          <button type="button" className="admin-btn secondary" disabled={!dirty} onClick={onDiscard}>
            Discard
          </button>
          <button type="button" className="admin-btn primary" disabled={!dirty} onClick={onSave}>
            Save
          </button>
        </div>
      </div>

      {temporaryPassword && (
        <TemporaryPassword
          username={user.username}
          password={temporaryPassword}
          onDismiss={onDismissTemporaryPassword}
        />
      )}
    </li>
  );
}

export default AdminUserCard;
