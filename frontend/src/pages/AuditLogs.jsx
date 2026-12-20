import React, { useEffect, useState } from 'react';
import { ShieldCheck, RefreshCw, Eye, Search } from 'lucide-react';
import { api } from '../services/api';
import Modal from '../components/Modal';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState({
    totalEvents: 0,
    deniedEvents: 0,
    aiViolations: 0,
    phiEvents: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState('');
  const [limit, setLimit] = useState('100');
  const [search, setSearch] = useState('');

  const [detailLog, setDetailLog] = useState(null);

  const loadStats = async () => {
    try {
      const res = await api.get('/audit/stats');
      if (res.success && res.stats) {
        setStats(res.stats);
      }
    } catch {
      // Non-fatal
    }
  };

  const loadLogs = async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    if (statusFilter !== 'ALL') params.append('status', statusFilter);
    if (actionFilter) params.append('action', actionFilter);
    if (limit) params.append('limit', limit);
    if (search.trim()) params.append('search', search.trim());

    try {
      const res = await api.get(`/audit?${params.toString()}`);
      setLogs(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadLogs();
    }, 250);
    return () => clearTimeout(t);
  }, [statusFilter, actionFilter, limit, search]);

  return (
    <div className="container mt-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="d-flex align-items-center gap-2">
            <ShieldCheck size={28} className="text-primary" />
            <span>Security Audit Logs</span>
          </h1>
          <p className="text-muted mb-0">
            Tamper-evident HIPAA &amp; AI security event trail
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline-primary d-flex align-items-center gap-1"
          onClick={() => {
            loadStats();
            loadLogs();
          }}
        >
          <RefreshCw size={16} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Metrics */}
      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="card bg-primary text-white">
            <div className="card-body">
              <div className="small">Total Events</div>
              <h3 className="mb-0">{(stats.totalEvents || 0).toLocaleString()}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-danger text-white">
            <div className="card-body">
              <div className="small">Denied Events</div>
              <h3 className="mb-0">{(stats.deniedEvents || 0).toLocaleString()}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-warning text-dark">
            <div className="card-body">
              <div className="small">AI Violations</div>
              <h3 className="mb-0">{(stats.aiViolations || 0).toLocaleString()}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-info text-white">
            <div className="card-body">
              <div className="small">PHI Events</div>
              <h3 className="mb-0">{(stats.phiEvents || 0).toLocaleString()}</h3>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-4">
              <div className="input-group">
                <span className="input-group-text">
                  <Search size={16} />
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search actor, resource, action..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="col-md-3">
              <select
                className="form-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Outcomes</option>
                <option value="SUCCESS">SUCCESS</option>
                <option value="DENIED">DENIED</option>
              </select>
            </div>
            <div className="col-md-3">
              <select
                className="form-select"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
              >
                <option value="">All Actions</option>
                <option value="AI_PROMPT_INJECTION_DETECTED">AI_PROMPT_INJECTION_DETECTED</option>
                <option value="AI_TOOL_IDOR_VIOLATION_BLOCKED">AI_TOOL_IDOR_VIOLATION_BLOCKED</option>
                <option value="AUTH_LOGIN">AUTH_LOGIN</option>
                <option value="PATIENT_READ">PATIENT_READ</option>
              </select>
            </div>
            <div className="col-md-2">
              <select
                className="form-select"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
              >
                <option value="50">50 rows</option>
                <option value="100">100 rows</option>
                <option value="250">250 rows</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="card-header d-flex justify-content-between align-items-center">
          <h5 className="mb-0">Audit Events</h5>
          <span className="text-muted small">Showing {logs.length} records</span>
        </div>
        <div className="card-body p-0">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status" />
            </div>
          ) : error ? (
            <div className="text-center py-4 text-danger">{error}</div>
          ) : logs.length === 0 ? (
            <div className="text-center py-4 text-muted">No audit logs matching query</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Timestamp (UTC)</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Resource</th>
                    <th>HTTP</th>
                    <th>Outcome</th>
                    <th className="text-center">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log, idx) => {
                    const ts = log.timestamp
                      ? new Date(log.timestamp).toISOString().replace('T', ' ').substring(0, 19)
                      : '-';
                    return (
                      <tr key={log.id || idx}>
                        <td className="font-monospace-sm text-nowrap">{ts}</td>
                        <td>
                          <div>
                            <strong>{log.actor_username || 'System / Client'}</strong>
                          </div>
                          <small className="text-muted">
                            <span className="badge bg-secondary me-1">
                              {log.actor_role || 'Anonymous'}
                            </span>
                            ID: {log.actor_id || '-'}
                          </small>
                        </td>
                        <td>
                          <span
                            className={`badge font-monospace-sm ${
                              log.action?.includes('AI_PROMPT_INJECTION')
                                ? 'bg-danger'
                                : log.action?.includes('AI_TOOL_IDOR')
                                ? 'bg-warning text-dark'
                                : log.action?.includes('AI_')
                                ? 'bg-info text-dark'
                                : 'bg-light text-dark border'
                            }`}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td>
                          <small className="text-muted font-monospace-sm">
                            {log.resource_type || '-'} ({log.resource_id || '-'})
                          </small>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              log.http_status === 200 || log.http_status === 201
                                ? 'bg-success'
                                : log.http_status >= 400
                                ? 'bg-danger'
                                : 'bg-secondary'
                            }`}
                          >
                            {log.http_status || '-'}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              log.status === 'DENIED' ? 'badge-denied' : 'badge-success-audit'
                            }`}
                          >
                            {log.status || 'SUCCESS'}
                          </span>
                        </td>
                        <td className="text-center">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => setDetailLog(log)}
                          >
                            <Eye size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Detail Modal */}
      <Modal
        show={Boolean(detailLog)}
        onClose={() => setDetailLog(null)}
        title="Audit Event Payload"
        size="lg"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setDetailLog(null)}>
            Close
          </button>
        }
      >
        <pre className="bg-body-tertiary p-3 rounded small mb-0" style={{ maxHeight: '60vh', overflow: 'auto' }}>
          {detailLog ? JSON.stringify(detailLog, null, 2) : ''}
        </pre>
      </Modal>
    </div>
  );
}
