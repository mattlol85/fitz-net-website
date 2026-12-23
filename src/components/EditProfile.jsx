import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { DEFAULT_BOARD_COLOR } from '../constants';
import { getSite } from '../site';
import '../css/EditProfile.css';

// Shared with Lori-Net: the ui-* classes only go on the Fitz-Net page, so Lori's markup is unchanged.
const cx = (...names) => names.filter(Boolean).join(' ');

function EditProfile() {
  const { user, loading: authLoading, isAuthenticated, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const isFitz = getSite().id === 'fitznet';
  const ui = (classes) => (isFitz ? classes : undefined);

  useEffect(() => {
    if (user) {
      setUsername(user.username || '');
      setEmail(user.email || '');
    }
  }, [user]);

  const validateEmail = (value) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!username || !email) {
      setError('Username and email are required');
      return;
    }

    if (!validateEmail(email)) {
      setError('Please enter a valid email address');
      return;
    }

    if (password || confirmPassword) {
      if (password.length < 6) {
        setError('Password must be at least 6 characters long');
        return;
      }

      if (password !== confirmPassword) {
        setError('Passwords do not match');
        return;
      }
    }

    setSaving(true);
    const result = await updateProfile({
      username,
      email,
      password: password || undefined,
    });
    setSaving(false);

    if (!result.success) {
      setError(result.message || 'Failed to update profile');
      return;
    }

    setSuccess('Profile updated successfully.');
    setPassword('');
    setConfirmPassword('');
  };

  if (authLoading) {
    return (
      <div className={cx('edit-profile-container', ui('ui-page ui-page--narrow'))}>
        <div className="edit-profile-card">
          <p>Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className={cx('edit-profile-container', ui('ui-page ui-page--narrow'))}>
      <div className="edit-profile-card">
        <form onSubmit={handleSubmit} className="edit-profile-form">
          <div className={cx('edit-profile-identity', ui('ui-card'))}>
            {isFitz ? (
              <div className="edit-profile-heading">
                <p className="ui-eyebrow">Account</p>
                <h1 className="ui-page-header__title">Profile</h1>
              </div>
            ) : (
              <h2 className="edit-profile-title">Edit Profile</h2>
            )}

            <div className={cx('form-group', ui('ui-field'))}>
              <label htmlFor="username" className={ui('ui-label')}>Username</label>
              <input
                type="text"
                id="username"
                className={ui('ui-input')}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                disabled={saving}
              />
            </div>

            <div className={cx('form-group', ui('ui-field'))}>
              <label htmlFor="email" className={ui('ui-label')}>Email</label>
              <input
                type="email"
                id="email"
                className={ui('ui-input')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                disabled={saving}
              />
            </div>

            <div className={cx('form-group', ui('ui-field'))}>
              <label className={ui('ui-label')}>Board Color</label>
              <div className="board-color-display" data-testid="board-color-display">
                <span
                  className="board-color-swatch"
                  style={{ background: user?.boardColor || DEFAULT_BOARD_COLOR }}
                  data-testid="board-color-swatch"
                />
                <span className="board-color-label">
                  {user?.boardColor || DEFAULT_BOARD_COLOR}
                </span>
                <span className="board-color-hint">(auto-assigned, permanent)</span>
              </div>
            </div>
          </div>

          <div className={cx('edit-profile-security', ui('ui-card'))}>
            <div className="form-divider">Change Password (Optional)</div>

            <div className={cx('form-group', ui('ui-field'))}>
              <label htmlFor="password" className={ui('ui-label')}>New Password</label>
              <input
                type="password"
                id="password"
                className={ui('ui-input')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank to keep current password"
                disabled={saving}
                autoComplete="new-password"
              />
            </div>

            <div className={cx('form-group', ui('ui-field'))}>
              <label htmlFor="confirmPassword" className={ui('ui-label')}>Confirm Password</label>
              <input
                type="password"
                id="confirmPassword"
                className={ui('ui-input')}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm your new password"
                disabled={saving}
                autoComplete="new-password"
              />
            </div>

            {error && (
              <div className={cx('error-message', ui('ui-alert ui-alert--danger'))} role={ui('alert')}>{error}</div>
            )}
            {success && (
              <div className={cx('success-message', ui('ui-alert ui-alert--success'))} role={ui('status')}>{success}</div>
            )}

            <div className="edit-profile-actions">
              <button
                type="button"
                className={cx('cancel-button', ui('ui-btn ui-btn--ghost'))}
                onClick={() => navigate('/')}
                disabled={saving}
              >
                Back
              </button>
              <button
                type="submit"
                className={cx('save-button', ui('ui-btn ui-btn--primary'))}
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EditProfile;
