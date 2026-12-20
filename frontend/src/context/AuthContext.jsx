import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, setOnUnauthorized } from '../services/api';

const AuthContext = createContext(null);

function isValidJwtFormat(token) {
  return Boolean(token && token.length >= 50 && token.split('.').length === 3);
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    const stored = localStorage.getItem('authToken');
    if (isValidJwtFormat(stored)) return stored;
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    return null;
  });

  const [user, setUser] = useState(() => {
    try {
      const storedUser = localStorage.getItem('user');
      return storedUser ? JSON.parse(storedUser) : null;
    } catch {
      return null;
    }
  });

  const [theme, setTheme] = useState(() => localStorage.getItem('mediqux-theme') || 'light');

  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme);
    localStorage.setItem('mediqux-theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setOnUnauthorized(logout);
  }, [logout]);

  const saveSession = useCallback((newToken, newUser) => {
    localStorage.setItem('authToken', newToken);
    localStorage.setItem('user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  }, []);

  const login = useCallback(
    async (username, password) => {
      const res = await api.post('/auth/login', { username, password });
      if (res.success && res.data?.token) {
        saveSession(res.data.token, res.data.user);
      }
      return res;
    },
    [saveSession]
  );

  const signup = useCallback(
    async (payload) => {
      const res = await api.post('/auth/signup', payload);
      if (res.success && res.data?.token) {
        saveSession(res.data.token, res.data.user);
      }
      return res;
    },
    [saveSession]
  );

  const role = (user?.role || '').toLowerCase();

  const value = {
    user,
    token,
    role,
    isAuthenticated: Boolean(token && user),
    isAdmin: role === 'admin',
    isDoctor: role === 'doctor',
    isPatient: role === 'patient',
    isClinical: role === 'admin' || role === 'doctor',
    theme,
    toggleTheme,
    login,
    signup,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
