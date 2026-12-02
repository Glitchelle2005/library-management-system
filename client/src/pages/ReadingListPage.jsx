import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useReadingList } from '../context/ReadingListContext';
import { useAuth } from '../context/AuthContext';

export default function ReadingListPage({ isBorrowCheckout = false }) {
  const { items, removeBook, clearList } = useReadingList();
  const { isAuthenticated, token } = useAuth();
  const navigate = useNavigate();

  const [submitting, setSubmitting] = useState(false);
  const [payingId, setPayingId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [borrowHistory, setBorrowHistory] = useState([]);

  const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const authToken = token || localStorage.getItem('token');

  const fetchMyBorrowRequests = useCallback(async () => {
    if (!isAuthenticated || !authToken) return;
    try {
      const response = await fetch(`${apiBase}/borrow-requests/my`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      if (response.ok) {
        const data = await response.json();
        setBorrowHistory(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore background fetch failures
    }
  }, [apiBase, authToken, isAuthenticated]);

  useEffect(() => {
    fetchMyBorrowRequests();
  }, [fetchMyBorrowRequests]);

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
      const response = await fetch(`${apiBase}/borrow-requests`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          bookIds: items.map((book) => Number(book.id)),
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const msg = Array.isArray(data.message)
          ? data.message.join(', ')
          : data.message || `Borrow request failed (${response.status})`;
        throw new Error(msg);
      }

      const count = items.length;
      clearList();
      setStatusMessage(
        `Submitted borrow request for ${count} ${count === 1 ? 'book' : 'books'}! A librarian will review your request shortly.`,
      );
      await fetchMyBorrowRequests();
    } catch (err) {
      setError(err.message || 'Failed to submit borrow request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayFine = async (requestId) => {
    setError('');
    setStatusMessage('');
    try {
      setPayingId(requestId);
      const sandboxRef = `psk_test_${requestId}_${Date.now()}`;
      const response = await fetch(`${apiBase}/borrow-requests/${requestId}/pay-fine`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          provider: 'paystack',
          reference: sandboxRef,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || 'Fine payment verification failed.');
      }

      setBorrowHistory((prev) =>
        prev.map((item) => (item.id === requestId ? data : item)),
      );
      setStatusMessage(
        `Fine for request #${requestId} verified and marked PAID (ref: ${sandboxRef}).`,
      );
    } catch (err) {
      setError(err.message || 'Unable to process fine payment.');
    } finally {
      setPayingId(null);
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
          <h2 className="section-heading">Selected Books ({items.length})</h2>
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
          <h2 className="section-heading">Your Borrow Requests ({borrowHistory.length})</h2>
          <ul className="bookings-list">
            {borrowHistory.map((record) => (
              <li key={record.id} className="booking-item">
                <div className="booking-item-info">
                  <div className="admin-item-top">
                    <strong>{record.book?.title || `Book #${record.bookId}`}</strong>
                    <span className={`status-pill status-${record.status.toLowerCase()}`}>
                      {record.status}
                    </span>
                  </div>
                  <span className="booking-item-time">
                    Due: {record.dueDate ? new Date(record.dueDate).toISOString().slice(0, 10) : 'TBD'}
                    {record.fineAmount > 0
                      ? ` · Fine: $${Number(record.fineAmount).toFixed(2)} (${record.finePaid ? 'PAID' : 'UNPAID'})`
                      : ''}
                  </span>
                </div>
                {record.fineAmount > 0 && !record.finePaid && (
                  <button
                    type="button"
                    onClick={() => handlePayFine(record.id)}
                    disabled={payingId === record.id}
                    className="btn-primary-sm"
                  >
                    {payingId === record.id ? 'Verifying...' : `Pay $${Number(record.fineAmount).toFixed(2)}`}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
