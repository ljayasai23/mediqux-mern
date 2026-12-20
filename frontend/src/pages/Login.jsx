import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  HeartPulse,
  User,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  ArrowLeft,
  Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function Login() {
  const { isAuthenticated, login, signup } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [isInitialSetup, setIsInitialSetup] = useState(false);
  const [checkingSetup, setCheckingSetup] = useState(true);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [signupForm, setSignupForm] = useState({
    firstName: '',
    lastName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    let mounted = true;
    async function checkSetup() {
      try {
        const result = await api.get('/auth/initial-config');
        if (mounted && result.success && !result.data?.hasUsers) {
          setIsInitialSetup(true);
          setMode('signup');
        }
      } catch (err) {
        if (mounted) {
          setError('Failed to check system setup');
        }
      } finally {
        if (mounted) setCheckingSetup(false);
      }
    }
    checkSetup();
    return () => {
      mounted = false;
    };
  }, []);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!username.trim() || !password) {
      setError('Please enter both username and password');
      return;
    }

    setLoading(true);
    try {
      const res = await login(username.trim(), password);
      if (res.success) {
        setSuccess('Login successful! Redirecting...');
        setTimeout(() => navigate('/', { replace: true }), 400);
      } else {
        setError(res.error || 'Login failed');
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const { firstName, lastName, username: suUser, email, password: suPass, confirmPassword } =
      signupForm;

    if (!firstName.trim() || !lastName.trim() || !suUser.trim() || !email.trim() || !suPass) {
      setError('Please fill in all fields');
      return;
    }

    if (suPass !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (suPass.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }

    setLoading(true);
    try {
      const res = await signup({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        username: suUser.trim(),
        email: email.trim(),
        password: suPass,
      });
      if (res.success) {
        setSuccess('Account created successfully! Redirecting...');
        setTimeout(() => navigate('/', { replace: true }), 400);
      } else {
        setError(res.error || 'Signup failed');
      }
    } catch (err) {
      setError(err.message || 'Signup failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container-fluid min-vh-100 d-flex align-items-center justify-content-center py-4">
      <div className="row w-100 justify-content-center">
        <div className="col-md-6 col-lg-4">
          <div className="card shadow">
            <div className="card-body p-4 p-md-5">
              <div className="text-center mb-4">
                <HeartPulse size={48} className="text-primary" />
                <h2 className="mt-3 text-primary fw-bold">Mediqux</h2>
                <p className="text-muted mb-0">
                  {mode === 'login' ? 'Sign in to your account' : 'Create your account'}
                </p>
              </div>

              {isInitialSetup && (
                <div className="alert alert-info d-flex align-items-center gap-2" role="alert">
                  <Info size={18} />
                  <span>
                    <strong>Welcome!</strong> No users found. Please create your admin account.
                  </span>
                </div>
              )}

              {error && (
                <div className="alert alert-danger alert-dismissible fade show" role="alert">
                  {error}
                  <button type="button" className="btn-close" onClick={() => setError('')} />
                </div>
              )}

              {success && (
                <div className="alert alert-success" role="alert">
                  {success}
                </div>
              )}

              {checkingSetup ? (
                <div className="text-center py-4">
                  <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Loading...</span>
                  </div>
                </div>
              ) : mode === 'login' ? (
                <>
                  <form onSubmit={handleLoginSubmit}>
                    <div className="mb-3">
                      <label htmlFor="username" className="form-label">
                        Username or Email
                      </label>
                      <div className="input-group">
                        <span className="input-group-text">
                          <User size={16} />
                        </span>
                        <input
                          type="text"
                          className="form-control"
                          id="username"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="mb-3">
                      <label htmlFor="password" className="form-label">
                        Password
                      </label>
                      <div className="input-group">
                        <span className="input-group-text">
                          <Lock size={16} />
                        </span>
                        <input
                          type={showPassword ? 'text' : 'password'}
                          className="form-control"
                          id="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                        />
                        <button
                          className="btn btn-outline-secondary"
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label="Toggle password visibility"
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <div className="d-grid mb-3">
                      <button type="submit" className="btn btn-primary" disabled={loading}>
                        <LogIn size={16} className="me-2" />
                        {loading ? 'Signing In...' : 'Sign In'}
                      </button>
                    </div>
                  </form>

                  <div className="text-center">
                    <p className="text-muted mb-0">
                      Don&apos;t have an account?{' '}
                      <button
                        type="button"
                        className="btn btn-link p-0"
                        onClick={() => {
                          setError('');
                          setMode('signup');
                        }}
                      >
                        Sign up here
                      </button>
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <form onSubmit={handleSignupSubmit}>
                    <div className="row">
                      <div className="col-md-6 mb-3">
                        <label htmlFor="firstName" className="form-label">
                          First Name
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          id="firstName"
                          value={signupForm.firstName}
                          onChange={(e) =>
                            setSignupForm((p) => ({ ...p, firstName: e.target.value }))
                          }
                          required
                        />
                      </div>
                      <div className="col-md-6 mb-3">
                        <label htmlFor="lastName" className="form-label">
                          Last Name
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          id="lastName"
                          value={signupForm.lastName}
                          onChange={(e) =>
                            setSignupForm((p) => ({ ...p, lastName: e.target.value }))
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="mb-3">
                      <label htmlFor="signupUsername" className="form-label">
                        Username
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        id="signupUsername"
                        value={signupForm.username}
                        onChange={(e) =>
                          setSignupForm((p) => ({ ...p, username: e.target.value }))
                        }
                        required
                      />
                    </div>

                    <div className="mb-3">
                      <label htmlFor="email" className="form-label">
                        Email
                      </label>
                      <input
                        type="email"
                        className="form-control"
                        id="email"
                        value={signupForm.email}
                        onChange={(e) => setSignupForm((p) => ({ ...p, email: e.target.value }))}
                        required
                      />
                    </div>

                    <div className="mb-3">
                      <label htmlFor="signupPassword" className="form-label">
                        Password
                      </label>
                      <input
                        type="password"
                        className="form-control"
                        id="signupPassword"
                        value={signupForm.password}
                        onChange={(e) =>
                          setSignupForm((p) => ({ ...p, password: e.target.value }))
                        }
                        required
                      />
                      <div className="form-text">Password should be at least 6 characters long.</div>
                    </div>

                    <div className="mb-3">
                      <label htmlFor="confirmPassword" className="form-label">
                        Confirm Password
                      </label>
                      <input
                        type="password"
                        className="form-control"
                        id="confirmPassword"
                        value={signupForm.confirmPassword}
                        onChange={(e) =>
                          setSignupForm((p) => ({ ...p, confirmPassword: e.target.value }))
                        }
                        required
                      />
                    </div>

                    <div className="d-grid mb-3">
                      <button type="submit" className="btn btn-success" disabled={loading}>
                        <UserPlus size={16} className="me-2" />
                        {loading ? 'Creating Account...' : 'Create Account'}
                      </button>
                    </div>
                  </form>

                  {!isInitialSetup && (
                    <div className="text-center">
                      <button
                        type="button"
                        className="btn btn-link"
                        onClick={() => {
                          setError('');
                          setMode('login');
                        }}
                      >
                        <ArrowLeft size={16} className="me-1" />
                        Back to Login
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
