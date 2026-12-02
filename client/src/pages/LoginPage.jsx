import React, { useState, useContext } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ReadingListContext } from '../context/ReadingListContext';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const readingListCtx = useContext(ReadingListContext);
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/';
  const guestCount = readingListCtx ? readingListCtx.items.length : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    try {
      setSubmitting(true);
      const rawUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
      const base = rawUrl.replace(/\/+$/, '');

      const response = await fetch(`${base}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const msg = Array.isArray(data.message)
          ? data.message.join(', ')
          : data.message || `Login failed (${response.status})`;
        throw new Error(msg);
      }

      const token = data.access_token || data.token;
      if (!token) {
        throw new Error('Authentication succeeded but no token was returned.');
      }

      const user = data.user || { email: email.trim() };

      // Store JWT in localStorage and update auth state
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      login(token, user);

      // Stretch task: merge guest localStorage reading list into the user's account
      if (readingListCtx?.mergeGuestReadingList) {
        readingListCtx.mergeGuestReadingList(user);
      }

      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page" data-testid="login-page">
      <div className="auth-card">
        <div className="auth-header">
          <h1 className="auth-title">Welcome Back</h1>
          <p className="auth-subtitle">
            Sign in to borrow books, manage your reading list, and book study spaces.
          </p>
        </div>

        {guestCount > 0 && (
          <div className="info-banner" role="note">
            📚 You have <strong>{guestCount}</strong>{' '}
            {guestCount === 1 ? 'book' : 'books'} in your guest reading list — signing in
            will automatically merge {guestCount === 1 ? 'it' : 'them'} into your account.
          </div>
        )}

        {error && (
          <div className="form-error" role="alert" data-testid="login-error">
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="login-email" className="form-label">
              Email Address
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="patron@library.org"
              className="form-input"
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="login-password" className="form-label">
              Password
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="form-input"
              autoComplete="current-password"
              required
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary btn-full"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="auth-footer">
          Don&apos;t have an account?{' '}
          <Link to="/register" state={{ from: location.state?.from }} className="auth-link">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
