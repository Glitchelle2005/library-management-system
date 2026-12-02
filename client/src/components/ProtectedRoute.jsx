import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { token: contextToken } = useAuth();
  const location = useLocation();

  let storedToken = null;
  try {
    storedToken = localStorage.getItem('token') || localStorage.getItem('access_token');
  } catch {
    storedToken = null;
  }

  const token = contextToken || storedToken;

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children ? children : <Outlet />;
}
