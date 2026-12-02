import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateOnly(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toISOString().slice(0, 10);
}

export default function AdminDashboardPage() {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState('borrows');
  const [borrowRequests, setBorrowRequests] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [bookingFilter, setBookingFilter] = useState('ALL');
  const [returnDates, setReturnDates] = useState({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const authToken = token || localStorage.getItem('token');

  const fetchAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const headers = {
        Authorization: `Bearer ${authToken}`,
      };
      const [borrowsRes, bookingsRes] = await Promise.all([
        fetch(`${apiBase}/borrow-requests`, { headers }),
        fetch(`${apiBase}/bookings`, { headers }),
      ]);

      if (!borrowsRes.ok) {
        const err = await borrowsRes.json().catch(() => ({}));
        throw new Error(err.message || `Failed to load borrow requests (${borrowsRes.status})`);
      }
      if (!bookingsRes.ok) {
        const err = await bookingsRes.json().catch(() => ({}));
        throw new Error(err.message || `Failed to load bookings (${bookingsRes.status})`);
      }

      const [borrowsData, bookingsData] = await Promise.all([
        borrowsRes.json(),
        bookingsRes.json(),
      ]);

      setBorrowRequests(Array.isArray(borrowsData) ? borrowsData : []);
      setBookings(Array.isArray(bookingsData) ? bookingsData : []);
    } catch (err) {
      setError(err.message || 'Unable to load admin records.');
    } finally {
      setLoading(false);
    }
  }, [apiBase, authToken]);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  const handleUpdateBorrow = async (requestId, nextStatus) => {
    setError('');
    setNotice('');
    try {
      const payload = { status: nextStatus };
      if (nextStatus === 'RETURNED' && returnDates[requestId]) {
        payload.returnDate = new Date(`${returnDates[requestId]}T12:00:00Z`).toISOString();
      }

      const response = await fetch(`${apiBase}/borrow-requests/${requestId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || `Failed to update request #${requestId}`);
      }

      setBorrowRequests((prev) =>
        prev.map((item) => (item.id === requestId ? data : item)),
      );

      if (nextStatus === 'RETURNED') {
        const fineMsg =
          data.fineAmount > 0
            ? ` Calculated overdue fine: $${Number(data.fineAmount).toFixed(2)}.`
            : ' Returned on time (no fine).';
        setNotice(`Borrow request #${requestId} marked RETURNED.${fineMsg}`);
      } else {
        setNotice(`Borrow request #${requestId} updated to ${nextStatus}.`);
      }
    } catch (err) {
      setError(err.message || 'Failed to update borrow request.');
    }
  };

  const handleUpdateBooking = async (bookingId, nextStatus) => {
    setError('');
    setNotice('');
    try {
      const response = await fetch(`${apiBase}/bookings/${bookingId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || `Failed to update booking #${bookingId}`);
      }

      setBookings((prev) =>
        prev.map((item) => (item.id === bookingId ? data : item)),
      );
      setNotice(`Booking #${bookingId} updated to ${nextStatus}.`);
    } catch (err) {
      setError(err.message || 'Failed to update booking.');
    }
  };

  const filteredBorrows =
    statusFilter === 'ALL'
      ? borrowRequests
      : borrowRequests.filter((r) => r.status === statusFilter);

  const filteredBookings =
    bookingFilter === 'ALL'
      ? bookings
      : bookings.filter((b) => b.status === bookingFilter);

  return (
    <div className="admin-page" data-testid="admin-dashboard">
      <header className="page-header">
        <h1 className="header-title">🛡️ Librarian Admin Dashboard</h1>
        <p className="header-subtitle">
          Approve or reject patron borrow requests, process returns with automatic fine calculation, and oversee study space bookings.
        </p>
      </header>

      <div className="admin-tabs">
        <button
          type="button"
          className={`admin-tab ${activeTab === 'borrows' ? 'active' : ''}`}
          onClick={() => setActiveTab('borrows')}
        >
          Borrow Requests ({borrowRequests.length})
        </button>
        <button
          type="button"
          className={`admin-tab ${activeTab === 'bookings' ? 'active' : ''}`}
          onClick={() => setActiveTab('bookings')}
        >
          Space Bookings ({bookings.length})
        </button>
        <button
          type="button"
          className="btn-outline-sm admin-refresh-btn"
          onClick={fetchAdminData}
        >
          ↻ Refresh
        </button>
      </div>

      {error && (
        <div className="form-error" role="alert">
          ⚠️ {error}
        </div>
      )}

      {notice && (
        <div className="form-success" role="status">
          ✅ {notice}
        </div>
      )}

      {loading ? (
        <div className="empty-box">
          <p className="muted-text">Loading admin records...</p>
        </div>
      ) : activeTab === 'borrows' ? (
        <section className="admin-section-card">
          <div className="admin-section-header">
            <h2 className="section-heading">Patron Borrow Requests</h2>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="genre-select"
              aria-label="Filter borrow requests by status"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="RETURNED">Returned</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>

          {filteredBorrows.length === 0 ? (
            <p className="muted-text">No borrow requests match this filter.</p>
          ) : (
            <div className="admin-list">
              {filteredBorrows.map((req) => (
                <div key={req.id} className="admin-item-card">
                  <div className="admin-item-main">
                    <div className="admin-item-top">
                      <strong>#{req.id} · {req.book?.title || `Book #${req.bookId}`}</strong>
                      <span className={`status-pill status-${req.status.toLowerCase()}`}>
                        {req.status}
                      </span>
                    </div>
                    <p className="muted-text">
                      Patron: <strong>{req.user?.name || req.user?.email}</strong> ({req.user?.email})
                    </p>
                    <p className="muted-text">
                      Due: {formatDateOnly(req.dueDate)}
                      {req.returnedAt ? ` · Returned: ${formatDateOnly(req.returnedAt)}` : ''}
                      {req.fineAmount > 0 ? (
                        <span className="fine-tag">
                          {' '}· Fine: ${Number(req.fineAmount).toFixed(2)}{' '}
                          ({req.finePaid ? 'PAID' : 'UNPAID'})
                        </span>
                      ) : null}
                    </p>
                  </div>

                  <div className="admin-item-actions">
                    {req.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleUpdateBorrow(req.id, 'APPROVED')}
                          className="btn-primary-sm"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateBorrow(req.id, 'REJECTED')}
                          className="btn-danger-sm"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {req.status === 'APPROVED' && (
                      <div className="return-controls">
                        <input
                          type="date"
                          value={returnDates[req.id] || ''}
                          onChange={(e) =>
                            setReturnDates((prev) => ({
                              ...prev,
                              [req.id]: e.target.value,
                            }))
                          }
                          className="date-input-sm"
                          title="Optional return date (leave blank for today)"
                          aria-label={`Return date for request ${req.id}`}
                        />
                        <button
                          type="button"
                          onClick={() => handleUpdateBorrow(req.id, 'RETURNED')}
                          className="btn-primary-sm"
                        >
                          Mark Returned
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="admin-section-card">
          <div className="admin-section-header">
            <h2 className="section-heading">Library Space Bookings</h2>
            <select
              value={bookingFilter}
              onChange={(e) => setBookingFilter(e.target.value)}
              className="genre-select"
              aria-label="Filter bookings by status"
            >
              <option value="ALL">All Statuses</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PENDING">Pending</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          {filteredBookings.length === 0 ? (
            <p className="muted-text">No space bookings match this filter.</p>
          ) : (
            <div className="admin-list">
              {filteredBookings.map((booking) => (
                <div key={booking.id} className="admin-item-card">
                  <div className="admin-item-main">
                    <div className="admin-item-top">
                      <strong>#{booking.id} · {booking.space?.name || `Space #${booking.spaceId}`}</strong>
                      <span className={`status-pill status-${booking.status.toLowerCase()}`}>
                        {booking.status}
                      </span>
                    </div>
                    <p className="muted-text">
                      Patron: <strong>{booking.user?.name || booking.user?.email}</strong> ({booking.user?.email})
                    </p>
                    <p className="muted-text">
                      🕒 {formatDateTime(booking.startTime)} → {formatDateTime(booking.endTime)}
                    </p>
                    {booking.notes && <p className="booking-item-notes">{booking.notes}</p>}
                  </div>

                  <div className="admin-item-actions">
                    {booking.status !== 'CONFIRMED' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateBooking(booking.id, 'CONFIRMED')}
                        className="btn-primary-sm"
                      >
                        Confirm
                      </button>
                    )}
                    {booking.status !== 'CANCELLED' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateBooking(booking.id, 'CANCELLED')}
                        className="btn-danger-sm"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
