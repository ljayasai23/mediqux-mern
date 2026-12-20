import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  HeartPulse,
  Bot,
  FileText,
  Activity,
  Users,
  ShieldCheck,
  LogOut,
  Sun,
  Moon,
  UserCircle,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
  const { user, role, isAdmin, isPatient, theme, toggleTheme, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const displayName = user?.firstName
    ? `${user.firstName} ${user.lastName || ''}`.trim()
    : user?.username || 'User';

  const roleLabel =
    role === 'admin'
      ? 'System Administrator'
      : role === 'doctor'
      ? 'Attending Physician'
      : 'Patient Portal';

  return (
    <div className="min-vh-100 d-flex flex-column">
      <nav className="navbar navbar-expand-lg sticky-top">
        <div className="container">
          <Link className="navbar-brand d-flex align-items-center gap-2" to="/">
            <HeartPulse size={24} />
            <span>Mediqux</span>
          </Link>

          <button
            className="navbar-toggler border-light text-white"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#mainNavbar"
            aria-controls="mainNavbar"
            aria-expanded="false"
            aria-label="Toggle navigation"
          >
            <span className="navbar-toggler-icon" />
          </button>

          <div className="collapse navbar-collapse" id="mainNavbar">
            <div className="navbar-nav ms-auto align-items-lg-center gap-1">
              {!isPatient && (
                <NavLink className="nav-link" to="/patients">
                  Patients
                </NavLink>
              )}

              {isAdmin && (
                <NavLink className="nav-link" to="/institutions">
                  Institutions
                </NavLink>
              )}

              {!isPatient && (
                <NavLink className="nav-link" to="/doctors">
                  Doctors
                </NavLink>
              )}

              <NavLink className="nav-link" to="/appointments">
                Appointments
              </NavLink>

              {!isPatient && (
                <>
                  <NavLink className="nav-link" to="/conditions">
                    Conditions
                  </NavLink>
                  <NavLink className="nav-link" to="/medications">
                    Medications
                  </NavLink>
                </>
              )}

              <NavLink className="nav-link" to="/prescriptions">
                Prescriptions
              </NavLink>

              <NavLink className="nav-link" to="/ai-assistant">
                <Bot size={16} />
                <span>AI Assistant</span>
              </NavLink>

              {isPatient ? (
                <NavLink className="nav-link" to="/lab-reports">
                  Lab Reports
                </NavLink>
              ) : (
                <div className="nav-item dropdown">
                  <a
                    className="nav-link dropdown-toggle"
                    href="#"
                    role="button"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                  >
                    Records <ChevronDown size={14} />
                  </a>
                  <ul className="dropdown-menu">
                    <li>
                      <NavLink className="dropdown-item d-flex align-items-center gap-2" to="/lab-reports">
                        <FileText size={16} />
                        <span>Lab Reports</span>
                      </NavLink>
                    </li>
                    <li>
                      <NavLink
                        className="dropdown-item d-flex align-items-center gap-2"
                        to="/diagnostic-studies"
                      >
                        <Activity size={16} />
                        <span>Diagnostic Studies</span>
                      </NavLink>
                    </li>
                  </ul>
                </div>
              )}

              <button
                type="button"
                className="theme-toggle-nav ms-lg-2"
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>

              <div className="nav-item dropdown">
                <a
                  className="nav-link dropdown-toggle d-flex align-items-center gap-1"
                  href="#"
                  id="userDropdown"
                  role="button"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                >
                  <UserCircle size={18} />
                  <span>{displayName}</span>
                </a>
                <ul className="dropdown-menu dropdown-menu-end">
                  <li>
                    <h6 className="dropdown-header">
                      <div>{displayName}</div>
                      <small className="text-muted">{roleLabel}</small>
                    </h6>
                  </li>
                  {isAdmin && (
                    <>
                      <li>
                        <hr className="dropdown-divider" />
                      </li>
                      <li>
                        <h6 className="dropdown-header text-uppercase small fw-bold text-muted">
                          Settings
                        </h6>
                      </li>
                      <li>
                        <NavLink className="dropdown-item d-flex align-items-center gap-2" to="/users">
                          <Users size={16} />
                          <span>User Management</span>
                        </NavLink>
                      </li>
                      <li>
                        <NavLink className="dropdown-item d-flex align-items-center gap-2" to="/audit-logs">
                          <ShieldCheck size={16} className="text-primary" />
                          <span>Security Audit Logs</span>
                        </NavLink>
                      </li>
                    </>
                  )}
                  <li>
                    <hr className="dropdown-divider" />
                  </li>
                  <li>
                    <button
                      type="button"
                      className="dropdown-item text-danger d-flex align-items-center gap-2"
                      onClick={handleLogout}
                    >
                      <LogOut size={16} />
                      <span>Logout</span>
                    </button>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                className="btn btn-outline-light btn-sm ms-lg-2 d-flex align-items-center gap-1"
                onClick={handleLogout}
                title="Logout"
              >
                <LogOut size={15} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-grow-1 pb-5">{children}</main>
    </div>
  );
}
