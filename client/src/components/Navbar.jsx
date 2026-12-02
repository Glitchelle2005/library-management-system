import React, { useContext } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ReadingListContext } from '../context/ReadingListContext';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const readingListCtx = useContext(ReadingListContext);
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  const readingListCount = readingListCtx ? readingListCtx.items.length : 0;
  const mergeNotice = readingListCtx?.mergeNotice;
  const dismissMergeNotice = readingListCtx?.dismissMergeNotice;

  const handleLogout = () => {
    // Clear auth token first so ReadingListContext keeps the user's account list untouched
    logout();
    if (readingListCtx?.resetForLogout) {
      readingListCtx.resetForLogout();
    }
    navigate('/');
  };

  return (
    <>
      <nav className="navbar" aria-label="Main navigation">
        <div className="navbar-inner">
          <Link to="/" className="navbar-brand">
            📚 LibraryHub
          </Link>

          <div className="navbar-links">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Catalog
            </NavLink>
            <NavLink
              to="/spaces"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Book a Space
            </NavLink>
            <NavLink
              to="/reading-list"
              className={({ isActive }) => `nav-link nav-reading-list ${isActive ? 'active' : ''}`}
              data-testid="navbar-reading-list"
            >
              Reading List
              <span
                className="reading-list-count"
                data-testid="reading-list-count"
                aria-label={`${readingListCount} books in reading list`}
              >
                {readingListCount}
              </span>
            </NavLink>
            {isAuthenticated && user?.role === 'LIBRARIAN' && (
              <NavLink
                to="/admin"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                data-testid="navbar-admin"
              >
                Admin
              </NavLink>
            )}
          </div>

          <div className="navbar-auth">
            {isAuthenticated ? (
              <div className="nav-user-group">
                <span className="nav-user-pill" title={user?.email || 'Authenticated user'}>
                  {user?.name || user?.email || 'Patron'}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="nav-btn nav-btn-outline"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="nav-auth-links">
                <Link to="/login" className="nav-btn nav-btn-outline">
                  Login
                </Link>
                <Link to="/register" className="nav-btn nav-btn-primary">
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </nav>

      {mergeNotice && (
        <div className="merge-banner" role="status" data-testid="merge-notice">
          <span>✨ {mergeNotice}</span>
          <button
            type="button"
            onClick={dismissMergeNotice}
            className="merge-banner-close"
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      )}
    </>
  );
}
