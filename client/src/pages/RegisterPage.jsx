import React, { useState, useContext } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ReadingListContext } from '../context/ReadingListContext';

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('PATRON');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const readingListCtx = useContext(ReadingListContext);
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    try {
      setSubmitting(true);
      const rawUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
      const base = rawUrl.replace(/\/+$/, '');

      const payload = {
        email: email.trim(),
        password,
        role,
      };
      if (name.trim()) {
        payload.name = name.trim();
      }

      const response = await fetch(`${base}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const msg = Array.isArray(data.message)
          ? data.message.join(', ')
          : data.message || `Registration failed (${response.status})`;
        throw new Error(msg);
      }

      const token = data.access_token || data.token;
      if (!token) {
        throw new Error('Account created, but no token was returned.');
      }

      const user = data.user || { email: email.trim(), name: name.trim(), role };

      // Store JWT in localStorage and update auth state
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      login(token, user);

      // Carry over / merge any guest reading list items into the newly registered account
      if (readingListCtx?.mergeGuestReadingList) {
        readingListCtx.mergeGuestReadingList(user);
      }

      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to register. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page" data-testid="register-page">
      <div className="auth-card">
        <div className="auth-header">
          <h1 className="auth-title">Create Account</h1>
          <p className="auth-subtitle">
            Join the library to reserve books and book quiet study spaces.
          </p>
        </div>

        {error && (
          <div className="form-error" role="alert" data-testid="register-error">
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="register-name" className="form-label">
              Full Name
            </label>
            <input
              id="register-name"
              name="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
              className="form-input"
              autoComplete="name"
            />
          </div>

          <div className="form-group">
            <label htmlFor="register-email" className="form-label">
              Email Address
            </label>
            <input
              id="register-email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jane@example.com"
              className="form-input"
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="register-password" className="form-label">
              Password
            </label>
            <input
              id="register-password"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="form-input"
              autoComplete="new-password"
              minLength={6}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="register-role" className="form-label">
              Account Type
            </label>
            <select
              id="register-role"
              name="role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="form-input"
            >
              <option value="PATRON">Patron</option>
              <option value="LIBRARIAN">Librarian</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary btn-full"
          >
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account?{' '}
          <Link to="/login" state={{ from: location.state?.from }} className="auth-link">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
