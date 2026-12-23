import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { createUser } from '../services/api';
import { getSite } from '../site';
import '../css/Register.css';

// Shared with Lori-Net: the ui-* classes only go on the Fitz-Net page, so Lori's markup is unchanged.
const cx = (...names) => names.filter(Boolean).join(' ');

function Register() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();
  const site = getSite();
  const isFitz = site.id === 'fitznet';
  const ui = (classes) => (isFitz ? classes : undefined);

  const validateEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // Validation
    if (!username || !email || !password || !confirmPassword) {
      setError('Please fill in all fields');
      setLoading(false);
      return;
    }

    if (!validateEmail(email)) {
      setError('Please enter a valid email address');
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long');
      setLoading(false);
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      setLoading(false);
      return;
    }

    try {
      // Create user account
      const result = await createUser(username, email, password);

      if (result.success) {
        // Automatically log in the user after successful registration
        const loginResult = await login(username, password);

        if (loginResult.success) {
          // Redirect to homepage after successful login
          navigate('/');
        } else {
          // Registration succeeded but auto-login failed, redirect to login page
          navigate('/login', {
            state: { message: 'Account created successfully! Please log in.' }
          });
        }
      } else {
        setError(result.message || 'Registration failed. Please try again.');
      }
    } catch {
      setError('An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const heading = (
    <h2 className={cx('register-title', ui('ui-card__title'))}>
      {isFitz ? 'Sign up' : 'Create Your Fitz-Net Account'}
    </h2>
  );

  return (
    <div className={cx('register-container', ui('ui-page ui-page--narrow'))}>
      <div className="auth-cover" aria-hidden="true">
        <img src={site.logo} alt="" className="auth-cover__logo" />
        <p className="auth-cover__name">{site.name}</p>
      </div>
      <div className={cx('register-card', ui('ui-card'))}>
        {isFitz ? (
          <div className="register-header ui-card__header">
            {heading}
            <p className="register-subtitle">Create your Fitz-Net account</p>
          </div>
        ) : (
          heading
        )}

        <form onSubmit={handleSubmit} className={cx('register-form', ui('ui-card__body ui-stack'))} role="form">
          <div className={cx('form-group', ui('ui-field'))}>
            <label htmlFor="username" className={ui('ui-label')}>Username</label>
            <input
              type="text"
              id="username"
              className={ui('ui-input')}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Choose a username"
              disabled={loading}
              autoComplete="username"
              aria-describedby="username-hint"
            />
            <p id="username-hint" className={cx('username-hint', ui('ui-hint'))}>Usernames are not case-sensitive.</p>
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
              disabled={loading}
              autoComplete="email"
            />
          </div>

          <div className={cx('form-group', ui('ui-field'))}>
            <label htmlFor="password" className={ui('ui-label')}>Password</label>
            <input
              type="password"
              id="password"
              className={ui('ui-input')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password (min. 6 characters)"
              disabled={loading}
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
              placeholder="Confirm your password"
              disabled={loading}
              autoComplete="new-password"
            />
          </div>

          {error && (
            <div className={cx('error-message', ui('ui-alert ui-alert--danger'))} role="alert">{error}</div>
          )}

          <button
            type="submit"
            className={cx('register-button', ui('ui-btn ui-btn--primary ui-btn--lg ui-btn--block'))}
            disabled={loading}
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <div className={cx('register-footer', ui('ui-card__footer'))}>
          <p>
            Already have an account? <Link to="/login" className="login-link">Log in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Register;
