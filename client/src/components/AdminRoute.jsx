import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AdminRoute({ children }) {
  const { token, user } = useAuth();
  const location = useLocation();

  const authToken = token || localStorage.getItem('token');
  if (!authToken) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user?.role !== 'LIBRARIAN') {
    return (
      <div className="empty-box" data-testid="admin-forbidden">
        <h2 className="section-heading">Librarian Access Required</h2>
        <p className="muted-text">
          This admin dashboard is restricted to accounts with the <strong>LIBRARIAN</strong> role.
        </p>
        <Link to="/" className="btn-primary inline-btn">
          Return to Catalog
        </Link>
      </div>
    );
  }

  return children;
}
