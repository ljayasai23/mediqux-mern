import React, { useEffect, useState, useMemo } from 'react';
import { Stethoscope, Plus, Search, Pencil, Eye, Trash2, RotateCcw } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import AlertMessage from '../components/AlertMessage';
import { useAlert } from '../hooks/useAlert';

const EMPTY_FORM = {
  name: '',
  icd_code: '',
  category: '',
  severity: '',
  description: '',
};

export default function Conditions() {
  const { isClinical } = useAuth();
  const { alert, showAlert, dismissAlert } = useAlert();

  const [conditions, setConditions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState({
    total_conditions: 0,
    total_categories: 0,
    with_icd_codes: 0,
    high_severity: 0,
  });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [condRes, statsRes, catRes] = await Promise.allSettled([
        api.get('/conditions'),
        api.get('/conditions/stats/summary'),
        api.get('/conditions/categories/list'),
      ]);

      if (condRes.status === 'fulfilled' && condRes.value.success) {
        setConditions(condRes.value.data || []);
      }
      if (statsRes.status === 'fulfilled' && statsRes.value.success) {
        setStats(statsRes.value.data || {});
      }
      if (catRes.status === 'fulfilled' && catRes.value.success) {
        setCategories(catRes.value.data || []);
      }
    } catch (err) {
      showAlert(`Error loading conditions: ${err.message}`, 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conditions.filter((c) => {
      if (categoryFilter && c.category !== categoryFilter) return false;
      if (severityFilter && c.severity !== severityFilter) return false;
      if (q) {
        const hay = `${c.name} ${c.icd_code || ''} ${c.category || ''} ${c.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [conditions, search, categoryFilter, severityFilter]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = async (id) => {
    try {
      const res = await api.get(`/conditions/${id}`);
      if (res.success && res.data) {
        const c = res.data;
        setEditingId(id);
        setForm({
          name: c.name || '',
          icd_code: c.icd_code || '',
          category: c.category || '',
          severity: c.severity || '',
          description: c.description || '',
        });
        setModalOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading condition: ${err.message}`, 'danger');
    }
  };

  const openView = async (id) => {
    try {
      const res = await api.get(`/conditions/${id}`);
      if (res.success && res.data) {
        setSelected(res.data);
        setViewModalOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading condition details: ${err.message}`, 'danger');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showAlert('Condition name is required', 'warning');
      return;
    }

    if (form.icd_code.trim() && !/^[A-Z]\d{2}(\.\d+)?$/i.test(form.icd_code.trim())) {
      showAlert('ICD code should follow format: A12 or A12.34', 'warning');
      return;
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      icd_code: form.icd_code.trim().toUpperCase() || null,
      category: form.category || null,
      severity: form.severity || null,
    };

    setSaving(true);
    try {
      const res = editingId
        ? await api.put(`/conditions/${editingId}`, payload)
        : await api.post('/conditions', payload);

      if (res.success) {
        showAlert(res.message || 'Condition saved successfully', 'success');
        setModalOpen(false);
        loadAll();
      } else {
        showAlert(res.error || 'Failed to save condition', 'danger');
      }
    } catch (err) {
      showAlert(`Error saving condition: ${err.message}`, 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) return;
    try {
      const res = await api.delete(`/conditions/${id}`);
      if (res.success) {
        showAlert(res.message || 'Condition deleted', 'success');
        loadAll();
      } else {
        showAlert(res.error || 'Failed to delete condition', 'danger');
      }
    } catch (err) {
      showAlert(`Error deleting condition: ${err.message}`, 'danger');
    }
  };

  return (
    <div className="container mt-4">
      <AlertMessage alert={alert} onDismiss={dismissAlert} />

      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="d-flex align-items-center gap-2">
            <Stethoscope size={28} />
            <span>Medical Conditions</span>
          </h1>
          <p className="text-muted mb-0">Manage ICD-coded diagnoses and clinical conditions</p>
        </div>
        {isClinical && (
          <button type="button" className="btn btn-primary d-flex align-items-center gap-1" onClick={openAdd}>
            <Plus size={18} />
            <span>Add Condition</span>
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="card bg-primary text-white">
            <div className="card-body">
              <div className="small">Total Conditions</div>
              <h3 className="mb-0">{stats.total_conditions || 0}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-info text-white">
            <div className="card-body">
              <div className="small">Categories</div>
              <h3 className="mb-0">{stats.total_categories || 0}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-success text-white">
            <div className="card-body">
              <div className="small">With ICD Codes</div>
              <h3 className="mb-0">{stats.with_icd_codes || 0}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-danger text-white">
            <div className="card-body">
              <div className="small">High Severity</div>
              <h3 className="mb-0">{stats.high_severity || 0}</h3>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-5">
              <div className="input-group">
                <span className="input-group-text">
                  <Search size={16} />
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search by name, ICD code, description..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="col-md-3">
              <select
                className="form-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.category} value={c.category}>
                    {c.category} ({c.count})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-2">
              <select
                className="form-select"
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
              >
                <option value="">All Severities</option>
                <option value="Mild">Mild</option>
                <option value="Moderate">Moderate</option>
                <option value="Severe">Severe</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <div className="col-md-2">
              <button
                type="button"
                className="btn btn-outline-secondary w-100 d-flex align-items-center justify-content-center gap-1"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('');
                  setSeverityFilter('');
                }}
              >
                <RotateCcw size={15} />
                <span>Clear</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="card-header d-flex justify-content-between align-items-center">
          <h5 className="mb-0">Conditions Catalog</h5>
          <span className="badge bg-primary">{filtered.length} conditions</span>
        </div>
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-5 text-muted">No conditions found.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>ICD Code</th>
                    <th>Category</th>
                    <th>Severity</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.name}</strong>
                      </td>
                      <td>
                        {c.icd_code ? <code>{c.icd_code}</code> : <span className="text-muted">—</span>}
                      </td>
                      <td>{c.category || 'Uncategorized'}</td>
                      <td>
                        <span
                          className={`badge ${
                            c.severity === 'Severe' || c.severity === 'Critical'
                              ? 'bg-danger'
                              : c.severity === 'Moderate'
                              ? 'bg-warning text-dark'
                              : 'bg-secondary'
                          }`}
                        >
                          {c.severity || 'Not specified'}
                        </span>
                      </td>
                      <td>
                        <div className="btn-group btn-group-sm">
                          {isClinical && (
                            <button
                              type="button"
                              className="btn btn-outline-primary"
                              onClick={() => openEdit(c.id)}
                            >
                              <Pencil size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline-info"
                            onClick={() => openView(c.id)}
                          >
                            <Eye size={14} />
                          </button>
                          {isClinical && (
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              onClick={() => handleDelete(c.id, c.name)}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      <Modal
        show={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Condition' : 'Add Condition'}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="conditionForm" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Condition' : 'Save Condition'}
            </button>
          </>
        }
      >
        <form id="conditionForm" onSubmit={handleSave}>
          <div className="mb-3">
            <label className="form-label">Condition Name *</label>
            <input
              type="text"
              className="form-control"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
            />
          </div>
          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <label className="form-label">ICD Code</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g., I10 or E11.9"
                value={form.icd_code}
                onChange={(e) => setForm((f) => ({ ...f, icd_code: e.target.value }))}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Severity</label>
              <select
                className="form-select"
                value={form.severity}
                onChange={(e) => setForm((f) => ({ ...f, severity: e.target.value }))}
              >
                <option value="">Select Severity</option>
                <option value="Mild">Mild</option>
                <option value="Moderate">Moderate</option>
                <option value="Severe">Severe</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>
          <div className="mb-3">
            <label className="form-label">Category</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g., Cardiovascular, Endocrine"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            />
          </div>
          <div className="mb-3">
            <label className="form-label">Description</label>
            <textarea
              className="form-control"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        show={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        title="Condition Details"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setViewModalOpen(false)}>
            Close
          </button>
        }
      >
        {selected && (
          <div className="row g-2">
            <div className="col-12">
              <strong>Name:</strong> {selected.name}
            </div>
            <div className="col-6">
              <strong>ICD Code:</strong> {selected.icd_code || '—'}
            </div>
            <div className="col-6">
              <strong>Category:</strong> {selected.category || '—'}
            </div>
            <div className="col-6">
              <strong>Severity:</strong> {selected.severity || '—'}
            </div>
            <div className="col-12">
              <strong>Description:</strong> {selected.description || 'No description provided'}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
