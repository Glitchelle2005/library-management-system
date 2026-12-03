import React, { useState } from 'react';

export default function StarRating({
  value = 0,
  onChange = null,
  readOnly = false,
  size = 'md',
}) {
  const [hovered, setHovered] = useState(0);
  const activeValue = hovered || value;

  if (readOnly || !onChange) {
    const rounded = Math.round(value || 0);
    return (
      <span
        className={`star-rating star-rating-${size}`}
        aria-label={`Rated ${value || 0} out of 5 stars`}
      >
        {[1, 2, 3, 4, 5].map((star) => (
          <span
            key={star}
            className={`star-icon ${star <= rounded ? 'filled' : 'empty'}`}
            aria-hidden="true"
          >
            ★
          </span>
        ))}
      </span>
    );
  }

  return (
    <div
      className={`star-rating star-rating-interactive star-rating-${size}`}
      role="radiogroup"
      aria-label="Select a star rating from 1 to 5"
      onMouseLeave={() => setHovered(0)}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
          className={`star-btn ${star <= activeValue ? 'filled' : 'empty'}`}
          onMouseEnter={() => setHovered(star)}
          onClick={() => onChange(star)}
        >
          ★
        </button>
      ))}
    </div>
  );
}
