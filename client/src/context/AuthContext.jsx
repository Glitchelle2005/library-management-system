import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

const TOKEN_KEY = 'token';
const USER_KEY = 'user';

export const AuthContext = createContext(null);

function readStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || localStorage.getItem('access_token') || null;
  } catch {
    return null;
  }
}

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(readStoredToken);
  const [user, setUser] = useState(readStoredUser);

  // Keep in sync across browser tabs
  useEffect(() => {
    const handleStorage = () => {
      setToken(readStoredToken());
      setUser(readStoredUser());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const login = useCallback((jwtToken, userData = null) => {
    if (jwtToken) {
      localStorage.setItem(TOKEN_KEY, jwtToken);
      setToken(jwtToken);
    }
    if (userData) {
      localStorage.setItem(USER_KEY, JSON.stringify(userData));
      setUser(userData);
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('access_token');
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const value = {
    token,
    user,
    isAuthenticated: Boolean(token),
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context) {
    return context;
  }
  // Safe fallback if a component is tested outside AuthProvider
  const token = readStoredToken();
  return {
    token,
    user: readStoredUser(),
    isAuthenticated: Boolean(token),
    login: (jwtToken, userData) => {
      if (jwtToken) localStorage.setItem(TOKEN_KEY, jwtToken);
      if (userData) localStorage.setItem(USER_KEY, JSON.stringify(userData));
    },
    logout: () => {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem('access_token');
      localStorage.removeItem(USER_KEY);
    },
  };
}
