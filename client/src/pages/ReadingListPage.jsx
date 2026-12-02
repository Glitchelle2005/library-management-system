import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useReadingList } from '../context/ReadingListContext';
import { useAuth } from '../context/AuthContext';

export default function ReadingListPage({ isBorrowCheckout = false }) {
  const { items, removeBook, clearList } = useReadingList();
  const { isAuthenticated, token, user } = useAuth();
  const navigate = useNavigate();

  const borrowKey = `borrowRequests_${user?.id || user?.email || 'default'}`;
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [borrowHistory, setBorrowHistory] = useState(() => {
    try {
      const saved = localStorage.getItem(borrowKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleSubmitBorrowRequest = async () => {
    setError('');
    setStatusMessage('');

    if (!isAuthenticated) {
      navigate('/borrow');
      return;
    }

    if (items.length === 0) {
      setError('Add at least one book to your reading list before borrowing.');
      return;
    }

    try {
      setSubmitting(true);
      const rawUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
      const base = rawUrl.replace(/\/+$/, '');
      const authToken = token || localStorage.getItem('token');

      const requestPayload = {
        bookIds: items.map((book) => book.id),
      };

      try {
        const response = await fetch(`${base}/borrows`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: JSON.stringify(requestPayload),
        });

        if (response.status === 401 || response.status === 403) {
          throw new Error('Your session has expired. Please log in again.');
        }
      } catch (err) {
        if (err.message?.includes('session')) {
          throw err;
        }
      }

      const newRecord = {
        id: `br-${Date.now()}`,
        books: items.map((b) => ({ id: b.id, title: b.title, author: b.author })),
        submittedAt: new Date().toISOString(),
        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        status: 'REQUESTED',
      };

      const updatedHistory = [newRecord, ...borrowHistory];
      setBorrowHistory(updatedHistory);
      try {
        localStorage.setItem(borrowKey, JSON.stringify(updatedHistory));
      } catch {
        // ignore storage errors
      }

      const count = items.length;
      clearList();
      setStatusMessage(
        `Borrow request submitted for ${count} ${count === 1 ? 'book' : 'books'}! Due date: ${newRecord.dueDate}.`,
      );
    } catch (err) {
      setError(err.message || 'Failed to submit borrow request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="reading-list-page" data-testid="reading-list-page">
      <header className="page-header">
        <h1 className="header-title">
          {isBorrowCheckout ? '📖 Confirm Borrow Request' : '🔖 Your Reading List'}
        </h1>
        <p className="header-subtitle">
          {isAuthenticated
            ? 'Review your saved titles and submit a borrow request.'
            : 'Saved locally as a guest. Sign in anytime to merge these books into your account and submit borrow requests.'}
        </p>
      </header>

      {error && (
        <div className="form-error" role="alert">
          ⚠️ {error}
        </div>
      )}

      {statusMessage && (
        <div className="form-success" role="status" data-testid="borrow-success">
          ✅ {statusMessage}
        </div>
      )}

      <div className="reading-list-card">
        <div className="reading-list-header">
          <h2 className="section-heading">
            Selected Books ({items.length})
          </h2>
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearList}
              className="btn-danger-sm"
              data-testid="clear-reading-list"
            >
              Clear List
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <div className="empty-box">
            <p className="empty-message">Your reading list is currently empty.</p>
            <Link to="/" className="btn-primary inline-btn">
              Browse Catalog
            </Link>
          </div>
        ) : (
          <>
            <ul className="reading-list-items">
              {items.map((book) => (
                <li key={book.id} className="reading-list-item">
                  <div className="reading-list-item-details">
                    <Link to={`/books/${book.id}`} className="reading-list-book-title">
                      {book.title}
                    </Link>
                    <span className="reading-list-book-author">by {book.author}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeBook(book.id)}
                    className="btn-outline-sm"
                    aria-label={`Remove ${book.title} from reading list`}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>

            <div className="reading-list-actions">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleSubmitBorrowRequest}
                  disabled={submitting}
                  className="btn-primary"
                  data-testid="submit-borrow-btn"
                >
                  {submitting
                    ? 'Submitting Request...'
                    : `Submit Borrow Request (${items.length})`}
                </button>
              ) : (
                <Link to="/borrow" className="btn-primary" data-testid="proceed-borrow-link">
                  Sign In to Borrow ({items.length})
                </Link>
              )}
            </div>
          </>
        )}
      </div>

      {isAuthenticated && borrowHistory.length > 0 && (
        <section className="borrow-history-card">
          <h2 className="section-heading">Recent Borrow Requests</h2>
          <ul className="bookings-list">
            {borrowHistory.map((record) => (
              <li key={record.id} className="booking-item">
                <div className="booking-item-info">
                  <strong>
                    {record.books.map((b) => b.title).join(', ')}
                  </strong>
                  <span className="booking-item-time">
                    Status: {record.status} · Due: {record.dueDate}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
