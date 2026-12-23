import React from 'react';
import useCopy from '../hooks/useCopy';

function CopyIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function TemporaryPassword({ username, password, onDismiss }) {
  const [copied, copy] = useCopy();
  return (
    <div className="ui-alert ui-alert--warning admin-temp-password" role="status">
      <div className="admin-temp-password__content">
        <span className="admin-temp-password__title">Shown once</span>
        <p className="admin-temp-password-text">
          Temporary password for <strong>{username}</strong>. Share it with them; it is shown only once.
          They will be asked to choose a new password when they sign in.
        </p>
        <div className="admin-temp-password-row">
          <code className="admin-temp-password-value" aria-label={`Temporary password for ${username}`}>
            {password}
          </code>
          <button
            type="button"
            className="ui-icon-btn admin-copy-btn"
            aria-label={copied ? 'Copied' : 'Copy'}
            title={copied ? 'Copied' : 'Copy'}
            onClick={() => copy(password)}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
          </button>
          <button type="button" className="ui-btn ui-btn--sm ui-btn--ghost" onClick={onDismiss}>
            Done
          </button>
        </div>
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
  const initial = user.username.charAt(0).toUpperCase() || '?';

  return (
    <li className={`ui-card admin-user-card${dirty ? ' dirty' : ''}`}>
      <div className="ui-card__header admin-user-card__header">
        <div className="admin-user-identity">
          <span className="admin-avatar" aria-hidden="true">{initial}</span>
          <div className="admin-user-identity__text">
            <h3 className="admin-user-name">{user.username}</h3>
            <div className="admin-user-badges">
              {isSelf && <span className="ui-badge">You</span>}
              {dirty && <span className="ui-badge ui-badge--accent">Unsaved changes</span>}
              {user.passwordChangeRequired && (
                <span className="ui-badge ui-badge--warning">Password reset pending</span>
              )}
            </div>
          </div>
        </div>
        <span className="admin-user-count">{granted.length} granted</span>
      </div>

      <div className="ui-card__body admin-user-card__body">
        <ul className="admin-chips" aria-label={`Permissions for ${user.username}`}>
          {granted.length === 0 && <li className="admin-chips-empty">No permissions</li>}
          {granted.map((name) => (
            <li
              key={name}
              className={`ui-badge admin-chip${name === 'ADMIN' ? ' ui-badge--accent' : ''}`}
              title={descriptions[name] || undefined}
            >
              <span>{name}</span>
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

        <select
          className="ui-select"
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

        {temporaryPassword && (
          <TemporaryPassword
            username={user.username}
            password={temporaryPassword}
            onDismiss={onDismissTemporaryPassword}
          />
        )}
      </div>

      <div className="ui-card__footer admin-user-card__footer">
        <div className="admin-actions">
          {/* Resetting yourself would end your own session; use Edit Profile instead. */}
          {!isSelf && onResetPassword && (
            <>
              {resetArmed && (
                <button
                  type="button"
                  className="ui-btn ui-btn--sm ui-btn--ghost admin-actions__reset"
                  onClick={onCancelReset}
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                className={`ui-btn ui-btn--sm admin-actions__reset ${resetArmed ? 'ui-btn--danger armed' : 'ui-btn--ghost'}`}
                aria-label={resetArmed ? `Confirm password reset for ${user.username}` : `Reset password for ${user.username}`}
                onClick={onResetPassword}
              >
                {resetArmed ? 'Confirm reset' : 'Reset password'}
              </button>
            </>
          )}
          <button type="button" className="ui-btn ui-btn--sm ui-btn--ghost" disabled={!dirty} onClick={onDiscard}>
            Discard
          </button>
          <button type="button" className="ui-btn ui-btn--sm ui-btn--primary" disabled={!dirty} onClick={onSave}>
            Save
          </button>
        </div>
      </div>
    </li>
  );
}

export default AdminUserCard;
