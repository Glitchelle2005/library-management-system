import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import StarRating from './StarRating';

export default function ReviewSection({ bookId, initialReviews = [] }) {
  const { isAuthenticated, token, user } = useAuth();
  const apiBase = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const authToken = token || localStorage.getItem('token');

  const [reviews, setReviews] = useState(initialReviews);
  const [averageRating, setAverageRating] = useState(null);
  const [reviewCount, setReviewCount] = useState(initialReviews.length);
  const [distribution, setDistribution] = useState({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchReviews = useCallback(async () => {
    if (!bookId) return;
    try {
      const response = await fetch(`${apiBase}/books/${bookId}/reviews`);
      if (response.ok) {
        const data = await response.json();
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
        setAverageRating(data.averageRating ?? null);
        setReviewCount(data.reviewCount ?? 0);
        if (data.distribution) {
          setDistribution(data.distribution);
        }
      }
    } catch {
      // keep initial reviews if offline
    }
  }, [apiBase, bookId]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const myExistingReview = user
    ? reviews.find((r) => r.userId === user.id || r.user?.id === user.id)
    : null;

  useEffect(() => {
    if (myExistingReview) {
      setRating(myExistingReview.rating);
      setComment(myExistingReview.comment || '');
    }
  }, [myExistingReview?.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (rating < 1 || rating > 5) {
      setError('Please select a star rating between 1 and 5.');
      return;
    }

    try {
      setSubmitting(true);
      const response = await fetch(`${apiBase}/books/${bookId}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          rating: Number(rating),
          comment: comment.trim() || undefined,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const msg = Array.isArray(data.message)
          ? data.message.join(', ')
          : data.message || `Could not save review (${response.status})`;
        throw new Error(msg);
      }

      setSuccess(
        myExistingReview
          ? 'Your review has been updated!'
          : 'Thank you! Your review has been published.',
      );
      await fetchReviews();
    } catch (err) {
      setError(err.message || 'Unable to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (reviewId) => {
    setError('');
    setSuccess('');
    try {
      setDeletingId(reviewId);
      const response = await fetch(`${apiBase}/reviews/${reviewId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Failed to delete review.');
      }
      setComment('');
      setRating(5);
      setSuccess('Review removed.');
      await fetchReviews();
    } catch (err) {
      setError(err.message || 'Unable to delete review.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="detail-reviews-section" data-testid="review-section">
      <h2 className="section-heading">
        Community Reviews &amp; Ratings ({reviewCount})
      </h2>

      <div className="rating-summary-box">
        <div className="rating-average-col">
          <span className="rating-big-number">
            {averageRating !== null ? averageRating.toFixed(1) : '—'}
          </span>
          <StarRating value={averageRating || 0} readOnly size="md" />
          <span className="muted-text">
            {reviewCount === 0
              ? 'No ratings yet'
              : `Based on ${reviewCount} ${reviewCount === 1 ? 'review' : 'reviews'}`}
          </span>
        </div>

        <div className="rating-bars-col">
          {[5, 4, 3, 2, 1].map((star) => {
            const countForStar = distribution[star] || 0;
            const pct = reviewCount > 0 ? Math.round((countForStar / reviewCount) * 100) : 0;
            return (
              <div key={star} className="rating-bar-row">
                <span className="rating-bar-label">{star} ★</span>
                <div className="rating-bar-track">
                  <div className="rating-bar-fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="rating-bar-count">{countForStar}</span>
              </div>
            );
          })}
        </div>
      </div>

      {isAuthenticated ? (
        <form onSubmit={handleSubmit} className="review-form" data-testid="review-form">
          <h3 className="review-form-title">
            {myExistingReview ? 'Update Your Review' : 'Write a Review'}
          </h3>

          {error && <div className="form-error" role="alert">⚠️ {error}</div>}
          {success && <div className="form-success" role="status">✅ {success}</div>}

          <div className="form-group">
            <label className="form-label">Your Rating</label>
            <div className="star-picker-row">
              <StarRating value={rating} onChange={setRating} size="lg" />
              <span className="muted-text">{rating} / 5 stars</span>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="review-comment" className="form-label">
              Comment (optional)
            </label>
            <textarea
              id="review-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share what you liked or who would enjoy this book..."
              className="form-input review-textarea"
              maxLength={1000}
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting
              ? 'Saving...'
              : myExistingReview
                ? 'Update Review'
                : 'Submit Review'}
          </button>
        </form>
      ) : (
        <div className="info-banner">
          Want to rate this book?{' '}
          <Link to="/login" className="auth-link">
            Sign in
          </Link>{' '}
          to leave a star rating and review.
        </div>
      )}

      {reviews.length === 0 ? (
        <p className="muted-text">Be the first patron to review this title!</p>
      ) : (
        <div className="reviews-list">
          {reviews.map((review) => {
            const canDelete =
              isAuthenticated &&
              (user?.id === review.userId ||
                user?.id === review.user?.id ||
                user?.role === 'LIBRARIAN');

            return (
              <div key={review.id} className="review-card">
                <div className="review-card-top">
                  <div>
                    <StarRating value={review.rating} readOnly size="sm" />
                    <span className="review-user">
                      {review.user?.name || 'Library Patron'}
                    </span>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(review.id)}
                      disabled={deletingId === review.id}
                      className="btn-outline-sm"
                    >
                      {deletingId === review.id ? 'Deleting...' : 'Delete'}
                    </button>
                  )}
                </div>
                {review.comment && (
                  <p className="review-comment">&ldquo;{review.comment}&rdquo;</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
