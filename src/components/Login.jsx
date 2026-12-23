import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getSite } from '../site';
import '../css/Login.css';

function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();
  const site = getSite();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (!username || !password) {
      setError('Please enter both username and password');
      setLoading(false);
      return;
    }

    const result = await login(username, password);
    setLoading(false);

    if (result.success) {
      // Redirect to homepage after successful login
      navigate('/');
    } else {
      setError(result.message || 'Login failed. Please try again.');
    }
  };

  const invalid = error ? true : undefined;

  return (
    <div className="login-container ui-page ui-page--narrow">
      <div className="auth-cover" aria-hidden="true">
        <img src={site.logo} alt="" className="auth-cover__logo" />
        <p className="auth-cover__name">{site.name}</p>
      </div>
      <div className="login-card ui-card">
        <div className="login-header ui-card__header">
          <h2 className="login-title ui-card__title">Login to Fitz-Net</h2>
          <p className="login-subtitle">Welcome back</p>
        </div>

        <div className="login-body ui-card__body">
          <form onSubmit={handleSubmit} className="login-form ui-stack">
            <div className="ui-field">
              <label htmlFor="username" className="ui-label">Username</label>
              <input
                type="text"
                id="username"
                className="ui-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                disabled={loading}
                autoComplete="username"
                aria-invalid={invalid}
              />
            </div>

            <div className="ui-field">
              <label htmlFor="password" className="ui-label">Password</label>
              <input
                type="password"
                id="password"
                className="ui-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                disabled={loading}
                autoComplete="current-password"
                aria-invalid={invalid}
              />
            </div>

            {error && (
              <div className="login-error ui-alert ui-alert--danger" role="alert">{error}</div>
            )}

            <button
              type="submit"
              className="login-button ui-btn ui-btn--primary ui-btn--lg ui-btn--block"
              disabled={loading}
            >
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>
        </div>

        <div className="login-help ui-card__footer">
          <p>
            Don't have an account? <Link to="/register" className="register-link">Sign up</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Login;
