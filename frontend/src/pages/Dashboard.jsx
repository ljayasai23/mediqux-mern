import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  Building2,
  CalendarCheck,
  Calendar,
  Clock,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Settings,
  ClipboardList,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { isAdmin } = useAuth();
  const [stats, setStats] = useState({
    patients: 0,
    doctors: 0,
    institutions: 0,
    appointments: 0,
  });
  const [statsLoading, setStatsLoading] = useState(true);
  const [upcoming, setUpcoming] = useState([]);
  const [upcomingLoading, setUpcomingLoading] = useState(true);
  const [upcomingError, setUpcomingError] = useState('');
  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setStatsLoading(true);
      const [patientsRes, doctorsRes, institutionsRes, apptStatsRes] = await Promise.allSettled([
        api.get('/patients'),
        api.get('/doctors'),
        api.get('/institutions'),
        api.get('/appointments/stats/summary'),
      ]);

      if (!active) return;

      setStats({
        patients:
          patientsRes.status === 'fulfilled' && patientsRes.value?.success
            ? patientsRes.value.count ?? patientsRes.value.data?.length ?? 0
            : 0,
        doctors:
          doctorsRes.status === 'fulfilled' && doctorsRes.value?.success
            ? doctorsRes.value.count ?? doctorsRes.value.data?.length ?? 0
            : 0,
        institutions:
          institutionsRes.status === 'fulfilled' && institutionsRes.value?.success
            ? institutionsRes.value.count ?? institutionsRes.value.data?.length ?? 0
            : 0,
        appointments:
          apptStatsRes.status === 'fulfilled' && apptStatsRes.value?.success
            ? apptStatsRes.value.data?.total_appointments ?? 0
            : 0,
      });
      setStatsLoading(false);

      setUpcomingLoading(true);
      try {
        const res = await api.get('/appointments/dashboard/upcoming');
        if (active && res.success) {
          setUpcoming(res.data || []);
        }
      } catch (err) {
        if (active) setUpcomingError(err.message || 'Unable to load appointments');
      } finally {
        if (active) setUpcomingLoading(false);
      }

      if (isAdmin) {
        try {
          const h = await api.get('/health');
          if (active) setHealth(h);
        } catch {
          if (active) setHealthError(true);
        }
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  return (
    <div className="container mt-4">
      <div className="row">
        <div className="col-12">
          <h1>Dashboard</h1>
          <p className="text-muted">Welcome to Mediqux</p>
        </div>
      </div>

      {/* Quick Stats Cards */}
      <div className="row mt-3 g-3">
        <div className="col-md-3">
          <div className="card bg-primary text-white">
            <div className="card-body d-flex align-items-center gap-3">
              <Users size={36} />
              <div>
                <h6 className="card-title mb-0">Total Patients</h6>
                <h3 className="mb-0">
                  {statsLoading ? <span className="spinner-border spinner-border-sm" /> : stats.patients}
                </h3>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card bg-success text-white">
            <div className="card-body d-flex align-items-center gap-3">
              <UserCheck size={36} />
              <div>
                <h6 className="card-title mb-0">Total Doctors</h6>
                <h3 className="mb-0">
                  {statsLoading ? <span className="spinner-border spinner-border-sm" /> : stats.doctors}
                </h3>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card bg-warning text-white">
            <div className="card-body d-flex align-items-center gap-3">
              <Building2 size={36} />
              <div>
                <h6 className="card-title mb-0">Institutions</h6>
                <h3 className="mb-0">
                  {statsLoading ? (
                    <span className="spinner-border spinner-border-sm" />
                  ) : (
                    stats.institutions
                  )}
                </h3>
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card bg-info text-white">
            <div className="card-body d-flex align-items-center gap-3">
              <CalendarCheck size={36} />
              <div>
                <h6 className="card-title mb-0">Appointments</h6>
                <h3 className="mb-0">
                  {statsLoading ? (
                    <span className="spinner-border spinner-border-sm" />
                  ) : (
                    stats.appointments
                  )}
                </h3>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Upcoming Appointments */}
      <div className="row mt-4">
        <div className="col-12">
          <div className="card">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h5 className="mb-0 d-flex align-items-center gap-2">
                <Calendar size={18} />
                <span>Upcoming Appointments</span>
              </h5>
              <Link to="/appointments" className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1">
                <span>View All</span>
                <ArrowRight size={14} />
              </Link>
            </div>
            <div className="card-body">
              {upcomingLoading ? (
                <div className="d-flex align-items-center gap-2">
                  <div className="spinner-border spinner-border-sm" role="status" />
                  <span>Loading appointments...</span>
                </div>
              ) : upcomingError ? (
                <div className="text-center py-3 text-danger">{upcomingError}</div>
              ) : upcoming.length === 0 ? (
                <div className="text-center py-4 text-muted">
                  <Calendar size={28} className="mb-2" />
                  <div>No upcoming appointments</div>
                  <small>Schedule new appointments to see them here</small>
                </div>
              ) : (
                <div className="row g-3">
                  {upcoming.map((appt) => {
                    const date = new Date(appt.appointment_date);
                    const isToday = date.toDateString() === new Date().toDateString();
                    return (
                      <div key={appt.id} className="col-md-6 col-lg-4">
                        <div className={`border rounded p-3 h-100 ${isToday ? 'border-warning border-2' : ''}`}>
                          <div className="fw-medium text-primary mb-1">
                            {appt.patient_first_name} {appt.patient_last_name}
                          </div>
                          <div className="small text-muted mb-1">
                            Dr. {appt.doctor_first_name} {appt.doctor_last_name}
                          </div>
                          {appt.type && (
                            <div className="small text-muted mb-2 d-flex align-items-center gap-1">
                              <ClipboardList size={14} />
                              <span>{appt.type}</span>
                            </div>
                          )}
                          <div className="d-flex justify-content-between align-items-center mt-2">
                            <span className={`small fw-medium ${isToday ? 'text-warning' : 'text-muted'}`}>
                              <Calendar size={13} className="me-1" />
                              {isToday ? 'Today' : date.toLocaleDateString()}
                            </span>
                            <span className="small text-muted">
                              <Clock size={13} className="me-1" />
                              {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* System Status (Admin Only) */}
      {isAdmin && (
        <div className="row mt-4">
          <div className="col-12">
            <div className="card">
              <div className="card-body d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2">
                <div className="d-flex align-items-center gap-2 text-muted">
                  <Settings size={18} />
                  <span className="fw-semibold">System Status</span>
                </div>
                {healthError ? (
                  <div className="d-flex align-items-center gap-2 text-danger">
                    <XCircle size={18} />
                    <span>System Offline — Unable to connect to backend</span>
                  </div>
                ) : health ? (
                  <div className="d-flex align-items-center gap-3">
                    <span className="d-flex align-items-center gap-1 text-success fw-medium">
                      <CheckCircle2 size={18} />
                      <span>System Online</span>
                    </span>
                    <small className="text-muted">
                      Node.js {health.nodeVersion} • Uptime: {Math.floor((health.uptime || 0) / 60)}m
                    </small>
                    <small className="text-muted">
                      {health.timestamp ? new Date(health.timestamp).toLocaleString() : ''}
                    </small>
                  </div>
                ) : (
                  <div className="d-flex align-items-center gap-2 text-muted">
                    <div className="spinner-border spinner-border-sm" role="status" />
                    <span className="small">Checking system status...</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
