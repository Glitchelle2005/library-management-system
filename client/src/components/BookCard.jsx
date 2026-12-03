import React, { useContext } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { ReadingListContext } from '../context/ReadingListContext';

export default function BookCard({ book }) {
  const readingListCtx = useContext(ReadingListContext);

  if (!book) return null;

  let inRouter = false;
  try {
    inRouter = useInRouterContext();
  } catch (e) {
    inRouter = false;
  }

  const detailUrl = `/books/${book.id}`;
  const isSaved = readingListCtx ? readingListCtx.isInReadingList(book.id) : false;

  const handleToggleReadingList = () => {
    if (!readingListCtx) return;
    if (isSaved) {
      readingListCtx.removeBook(book.id);
    } else {
      readingListCtx.addBook(book);
    }
  };

  return (
    <div className="book-card" data-testid={`book-card-${book.id}`}>
      <div className="book-card-body">
        <div className="book-card-top-row">
          <span className="book-genre-pill">{book.genre?.name || 'General'}</span>
          {book.averageRating !== null && book.averageRating !== undefined && (
            <span className="book-rating-badge" title={`${book.reviewCount || 0} reviews`}>
              ★ {Number(book.averageRating).toFixed(1)}
              {book.reviewCount ? ` (${book.reviewCount})` : ''}
            </span>
          )}
        </div>
        <h3 className="book-title">{book.title}</h3>
        <p className="book-author">by {book.author}</p>
        {book.publishedYear && (
          <p className="book-year">Published: {book.publishedYear}</p>
        )}
        <div className="book-copies">
          <span className={`copies-badge ${book.availableCopies > 0 ? 'available' : 'unavailable'}`}>
            {book.availableCopies > 0 ? `${book.availableCopies} available` : 'Out of stock'}
          </span>
        </div>
      </div>
      <div className="book-card-footer">
        {readingListCtx && (
          <button
            type="button"
            onClick={handleToggleReadingList}
            className={`reading-list-toggle-btn ${isSaved ? 'saved' : ''}`}
            data-testid={`toggle-reading-list-${book.id}`}
          >
            {isSaved ? '✓ In Reading List' : '+ Add to Reading List'}
          </button>
        )}
        {inRouter ? (
          <Link to={detailUrl} className="view-details-btn">
            View Details →
          </Link>
        ) : (
          <a href={detailUrl} className="view-details-btn">
            View Details →
          </a>
        )}
      </div>
    </div>
  );
}
