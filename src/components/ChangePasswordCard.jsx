import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import '../css/SessionExpiredCard.css';
import '../css/ChangePasswordCard.css';

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled):not([readonly])';
const MIN_LENGTH = 8;

function KeyIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="7.5" cy="15.5" r="4.5" />
      <path d="M10.7 12.3 21 2M16 7l3 3M18 5l2 2" />
    </svg>
  );
}

/**
 * Shown instead of signing in when an admin has reset the password: the temporary password was
 * right, and the user must choose a new one before any session starts. Opened by AuthContext from
 * every sign-in surface (the /login page, the site gate and the session-expired card).
 * `onSubmit(newPassword)` resolves { success, message }; on success the card closes.
 */
function ChangePasswordCard({ username, temporaryPassword, onSubmit, onCancel }) {
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const cardRef = useRef(null);
  const newPasswordRef = useRef(null);

  useEffect(() => {
    newPasswordRef.current?.focus();
  }, []);

  useEffect(() => {
    if (error) newPasswordRef.current?.focus();
  }, [error]);

  const onKeyDown = (event) => {
    // Keep page shortcuts and the dialogs underneath from reacting.
    event.stopPropagation();
    if (event.key !== 'Tab') return;
    const items = [...cardRef.current.querySelectorAll(FOCUSABLE)];
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const validate = () => {
    if (newPassword.length < MIN_LENGTH) return `Your new password must be at least ${MIN_LENGTH} characters long.`;
    if (newPassword !== confirm) return 'The two passwords do not match.';
    if (newPassword === temporaryPassword) return 'Choose a password different from the temporary one.';
    return '';
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError('');
    let result;
    try {
      result = await onSubmit(newPassword);
    } catch {
      result = null;
    }
    // On success the card closes; only a failure needs the form back.
    if (!result?.success) {
      setError(result?.message || 'Could not change your password. Please try again.');
      setNewPassword('');
      setConfirm('');
      setBusy(false);
    }
  };

  return createPortal(
    <div className="session-card__overlay change-password-card__overlay">
      <div
        ref={cardRef}
        className="session-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-password-title"
        aria-describedby="change-password-text"
        onKeyDown={onKeyDown}
      >
        <div className="session-card__icon">
          <KeyIcon />
        </div>
        <h2 id="change-password-title" className="session-card__title">
          Change your password
        </h2>
        <p id="change-password-text" className="session-card__text">
          An admin reset your password. Choose a new one to finish signing in. The temporary password
          stops working once you do.
        </p>

        <form className="session-card__form change-password-card__form" onSubmit={submit} noValidate>
          <div className="session-card__field">
            <label htmlFor="change-password-username">Username</label>
            <input id="change-password-username" type="text" value={username} readOnly autoComplete="username" />
          </div>
          <div className="session-card__field">
            <label htmlFor="change-password-new">New password</label>
            <input
              ref={newPasswordRef}
              id="change-password-new"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder={`At least ${MIN_LENGTH} characters`}
              autoComplete="new-password"
              aria-describedby="change-password-hint"
              disabled={busy}
            />
            <span id="change-password-hint" className="change-password-card__hint">
              At least {MIN_LENGTH} characters.
            </span>
          </div>
          <div className="session-card__field">
            <label htmlFor="change-password-confirm">Confirm new password</label>
            <input
              id="change-password-confirm"
              type="password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              placeholder="Type it again"
              autoComplete="new-password"
              disabled={busy}
            />
          </div>

          {error && (
            <div className="session-card__error" role="alert">
              {error}
            </div>
          )}

          <div className="session-card__actions">
            <button type="button" className="session-card__button session-card__button--secondary" onClick={onCancel} disabled={busy}>
              Cancel
            </button>
            <button
              type="submit"
              className="session-card__button session-card__button--primary"
              disabled={busy || !newPassword || !confirm}
            >
              {busy ? 'Saving…' : 'Change password'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default ChangePasswordCard;
