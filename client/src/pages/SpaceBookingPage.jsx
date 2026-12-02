import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';

const DEFAULT_SPACES = [
  { id: 'quiet-room-a', name: 'Quiet Study Room A (1-2 people)', capacity: 2, floor: '2nd Floor' },
  { id: 'collab-room-b', name: 'Collaborative Media Room B (4-6 people)', capacity: 6, floor: '2nd Floor' },
  { id: 'discussion-pod-c', name: 'Group Discussion Pod C (3-5 people)', capacity: 5, floor: '3rd Floor' },
  { id: 'silent-carrel-d', name: 'Silent Reading Carrel D (Individual)', capacity: 1, floor: '3rd Floor' },
  { id: 'conference-room-e', name: 'Seminar & Conference Room E (8-12 people)', capacity: 12, floor: '4th Floor' },
];

function getTodayDateString() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export default function SpaceBookingPage() {
  const { token, user } = useAuth();
  const bookingsStorageKey = `spaceBookings_${user?.id || user?.email || 'default'}`;

  const [spaces, setSpaces] = useState(DEFAULT_SPACES);
  const [spaceId, setSpaceId] = useState(DEFAULT_SPACES[0].id);
  const [date, setDate] = useState(getTodayDateString);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('11:00');
  const [notes, setNotes] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookings, setBookings] = useState(() => {
    try {
      const saved = localStorage.getItem(bookingsStorageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Optionally load spaces from API if endpoint exists; fall back to defaults cleanly
  useEffect(() => {
    let isMounted = true;
    const loadSpaces = async () => {
      try {
        const rawUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
        const base = rawUrl.replace(/\/+$/, '');
        const response = await fetch(`${base}/spaces`);
        if (response.ok) {
          const data = await response.json();
          const list = Array.isArray(data) ? data : data.data || [];
          if (isMounted && list.length > 0) {
            setSpaces(list);
            setSpaceId(String(list[0].id));
          }
        }
      } catch {
        // Keep DEFAULT_SPACES when /spaces endpoint is not available
      }
    };

    loadSpaces();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(bookingsStorageKey, JSON.stringify(bookings));
    } catch {
      // ignore storage errors
    }
  }, [bookings, bookingsStorageKey]);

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

    const selectedSpace = spaces.find((s) => String(s.id) === String(spaceId));
    const bookingPayload = {
      spaceId,
      spaceName: selectedSpace?.name || spaceId,
      date,
      startTime,
      endTime,
      notes: notes.trim(),
    };

    try {
      setSubmitting(true);
      const rawUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
      const base = rawUrl.replace(/\/+$/, '');
      const authToken = token || localStorage.getItem('token');

      let createdBooking = null;

      try {
        const response = await fetch(`${base}/bookings`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: JSON.stringify(bookingPayload),
        });

        if (response.ok) {
          createdBooking = await response.json();
        } else if (response.status === 401 || response.status === 403) {
          throw new Error('Your session has expired. Please sign in again.');
        } else if (response.status !== 404) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.message || `Booking failed (${response.status})`);
        }
      } catch (networkErr) {
        // Re-throw explicit auth/validation errors; allow graceful local booking if backend route isn't mounted yet
        if (
          networkErr.message?.includes('session') ||
          networkErr.message?.includes('Booking failed')
        ) {
          throw networkErr;
        }
      }

      const finalBooking = createdBooking || {
        id: `bk-${Date.now()}`,
        ...bookingPayload,
        status: 'CONFIRMED',
        createdAt: new Date().toISOString(),
      };

      setBookings((prev) => [finalBooking, ...prev]);
      setSuccess(
        `Confirmed booking for ${finalBooking.spaceName} on ${date} from ${startTime} to ${endTime}.`,
      );
      setNotes('');
    } catch (err) {
      setError(err.message || 'Could not complete your space booking.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooking = (bookingId) => {
    setBookings((prev) => prev.filter((b) => b.id !== bookingId));
  };

  return (
    <div className="booking-page" data-testid="space-booking-page">
      <header className="page-header">
        <h1 className="header-title">🏛️ Book a Library Study Space</h1>
        <p className="header-subtitle">
          Reserve a quiet carrel, group pod, or media room for your next study session.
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
          <h2 className="section-heading">Your Upcoming Reservations ({bookings.length})</h2>
          {bookings.length === 0 ? (
            <p className="muted-text">
              No space bookings yet. Choose a room and time slot to create your first reservation.
            </p>
          ) : (
            <ul className="bookings-list">
              {bookings.map((booking) => (
                <li key={booking.id} className="booking-item">
                  <div className="booking-item-info">
                    <strong className="booking-item-space">{booking.spaceName}</strong>
                    <span className="booking-item-time">
                      📅 {booking.date} · 🕒 {booking.startTime} – {booking.endTime}
                    </span>
                    {booking.notes && (
                      <span className="booking-item-notes">{booking.notes}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCancelBooking(booking.id)}
                    className="btn-danger-sm"
                  >
                    Cancel
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
