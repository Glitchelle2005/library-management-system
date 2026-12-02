import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';

const FALLBACK_SPACES = [
  { id: 1, name: 'Quiet Study Room A (Capacity: 2)' },
  { id: 2, name: 'Collaborative Media Room B (Capacity: 6)' },
  { id: 3, name: 'Group Discussion Pod C (Capacity: 5)' },
  { id: 4, name: 'Silent Reading Carrel D (Capacity: 1)' },
  { id: 5, name: 'Seminar & Conference Room E (Capacity: 12)' },
];

function getTodayDateString() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatTimeDisplay(value) {
  if (!value) return '';
  if (/^\d{2}:\d{2}/.test(value)) return value.slice(0, 5);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function SpaceBookingPage() {
  const { token } = useAuth();
  const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const authToken = token || localStorage.getItem('token');

  const [spaces, setSpaces] = useState(FALLBACK_SPACES);
  const [spaceId, setSpaceId] = useState(String(FALLBACK_SPACES[0].id));
  const [date, setDate] = useState(getTodayDateString);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('11:00');
  const [notes, setNotes] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookings, setBookings] = useState([]);

  const fetchMyBookings = useCallback(async () => {
    if (!authToken) return;
    try {
      const response = await fetch(`${apiBase}/bookings/my`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      if (response.ok) {
        const data = await response.json();
        setBookings(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore if offline
    }
  }, [apiBase, authToken]);

  useEffect(() => {
    let isMounted = true;
    const loadSpaces = async () => {
      try {
        const response = await fetch(`${apiBase}/spaces`);
        if (response.ok) {
          const data = await response.json();
          const list = Array.isArray(data) ? data : data.data || [];
          if (isMounted && list.length > 0) {
            setSpaces(list);
            setSpaceId(String(list[0].id));
          }
        }
      } catch {
        // fallback spaces already populated
      }
    };

    loadSpaces();
    fetchMyBookings();
    return () => {
      isMounted = false;
    };
  }, [apiBase, fetchMyBookings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!spaceId) {
      setError('Please select a study space.');
      return;
    }
    if (!date) {
      setError('Please choose a booking date.');
      return;
    }
    if (!startTime || !endTime) {
      setError('Please provide both a start time and an end time.');
      return;
    }
    if (endTime <= startTime) {
      setError('End time must be later than start time.');
      return;
    }

    try {
      setSubmitting(true);
      const response = await fetch(`${apiBase}/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          spaceId: Number(spaceId),
          date,
          startTime,
          endTime,
          notes: notes.trim() || undefined,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const msg = Array.isArray(data.message)
          ? data.message.join(', ')
          : data.message || `Booking failed (${response.status})`;
        throw new Error(msg);
      }

      setBookings((prev) => [data, ...prev]);
      setSuccess(
        `Confirmed booking for ${data.space?.name || `Space #${spaceId}`} on ${date} from ${startTime} to ${endTime}.`,
      );
      setNotes('');
    } catch (err) {
      setError(err.message || 'Could not complete your space booking.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    setError('');
    try {
      const response = await fetch(`${apiBase}/bookings/${bookingId}/cancel`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      if (response.ok) {
        const updated = await response.json();
        setBookings((prev) =>
          prev.map((b) => (b.id === bookingId ? updated : b)),
        );
      }
    } catch {
      setError('Failed to cancel booking.');
    }
  };

  return (
    <div className="booking-page" data-testid="space-booking-page">
      <header className="page-header">
        <h1 className="header-title">🏛️ Book a Library Study Space</h1>
        <p className="header-subtitle">
          Reserve a quiet carrel, group pod, or media room — double-booking conflicts are automatically prevented.
        </p>
      </header>

      <div className="booking-layout">
        <section className="booking-form-card">
          <h2 className="section-heading">Reservation Details</h2>

          {error && (
            <div className="form-error" role="alert" data-testid="booking-error">
              ⚠️ {error}
            </div>
          )}

          {success && (
            <div className="form-success" role="status" data-testid="booking-success">
              ✅ {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="booking-form" noValidate>
            <div className="form-group">
              <label htmlFor="space-select" className="form-label">
                Study Space
              </label>
              <select
                id="space-select"
                name="spaceId"
                value={spaceId}
                onChange={(e) => setSpaceId(e.target.value)}
                className="form-input"
                required
              >
                {spaces.map((space) => (
                  <option key={space.id} value={space.id}>
                    {space.name}
                    {space.capacity ? ` (${space.capacity} seats)` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="booking-date" className="form-label">
                Date
              </label>
              <input
                id="booking-date"
                name="date"
                type="date"
                value={date}
                min={getTodayDateString()}
                onChange={(e) => setDate(e.target.value)}
                className="form-input"
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="start-time" className="form-label">
                  Start Time
                </label>
                <input
                  id="start-time"
                  name="startTime"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="form-input"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="end-time" className="form-label">
                  End Time
                </label>
                <input
                  id="end-time"
                  name="endTime"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="form-input"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="booking-notes" className="form-label">
                Purpose / Notes (optional)
              </label>
              <input
                id="booking-notes"
                name="notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Group project prep, exam revision..."
                className="form-input"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary btn-full"
            >
              {submitting ? 'Confirming Reservation...' : 'Confirm Space Booking'}
            </button>
          </form>
        </section>

        <section className="bookings-list-card">
          <h2 className="section-heading">Your Reservations ({bookings.length})</h2>
          {bookings.length === 0 ? (
            <p className="muted-text">
              No space bookings yet. Choose a room and time slot to create your first reservation.
            </p>
          ) : (
            <ul className="bookings-list">
              {bookings.map((booking) => (
                <li key={booking.id} className="booking-item">
                  <div className="booking-item-info">
                    <div className="admin-item-top">
                      <strong className="booking-item-space">
                        {booking.space?.name || `Space #${booking.spaceId}`}
                      </strong>
                      <span className={`status-pill status-${(booking.status || 'CONFIRMED').toLowerCase()}`}>
                        {booking.status || 'CONFIRMED'}
                      </span>
                    </div>
                    <span className="booking-item-time">
                      📅 {booking.date} · 🕒 {formatTimeDisplay(booking.startTime)} – {formatTimeDisplay(booking.endTime)}
                    </span>
                    {booking.notes && (
                      <span className="booking-item-notes">{booking.notes}</span>
                    )}
                  </div>
                  {booking.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      onClick={() => handleCancelBooking(booking.id)}
                      className="btn-danger-sm"
                    >
                      Cancel
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
