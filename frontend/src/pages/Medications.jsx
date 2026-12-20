import React, { useEffect, useState, useMemo } from 'react';
import { Pill, Plus, Search, Pencil, Eye, Trash2, RotateCcw } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import AlertMessage from '../components/AlertMessage';
import { useAlert } from '../hooks/useAlert';

const EMPTY_FORM = {
  name: '',
  generic_name: '',
  manufacturer: '',
  description: '',
  dosage_forms_text: '',
  strengths_text: '',
  active_ingredients_text: '',
};

export default function Medications() {
  const { isClinical } = useAuth();
  const { alert, showAlert, dismissAlert } = useAlert();

  const [medications, setMedications] = useState([]);
  const [forms, setForms] = useState([]);
  const [manufacturers, setManufacturers] = useState([]);
  const [stats, setStats] = useState({
    total_medications: 0,
    total_manufacturers: 0,
    with_generic: 0,
  });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [formFilter, setFormFilter] = useState('');
  const [manufacturerFilter, setManufacturerFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [medRes, statsRes, formRes, mfgRes] = await Promise.allSettled([
        api.get('/medications'),
        api.get('/medications/stats/summary'),
        api.get('/medications/forms/available'),
        api.get('/medications/manufacturers/list'),
      ]);

      if (medRes.status === 'fulfilled' && medRes.value.success) {
        setMedications(medRes.value.data || []);
      }
      if (statsRes.status === 'fulfilled' && statsRes.value.success) {
        setStats(statsRes.value.data || {});
      }
      if (formRes.status === 'fulfilled' && formRes.value.success) {
        setForms(formRes.value.data || []);
      }
      if (mfgRes.status === 'fulfilled' && mfgRes.value.success) {
        setManufacturers(mfgRes.value.data || []);
      }
    } catch (err) {
      showAlert(`Error loading medications: ${err.message}`, 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medications.filter((m) => {
      if (formFilter && !(m.dosage_forms || []).includes(formFilter)) return false;
      if (manufacturerFilter && m.manufacturer !== manufacturerFilter) return false;
      if (q) {
        const hay = `${m.name} ${m.generic_name || ''} ${m.manufacturer || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [medications, search, formFilter, manufacturerFilter]);

  const splitCommaList = (str) =>
    str
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = async (id) => {
    try {
      const res = await api.get(`/medications/${id}`);
      if (res.success && res.data) {
        const m = res.data;
        setEditingId(id);
        setForm({
          name: m.name || '',
          generic_name: m.generic_name || '',
          manufacturer: m.manufacturer || '',
          description: m.description || '',
          dosage_forms_text: (m.dosage_forms || []).join(', '),
          strengths_text: (m.strengths || []).join(', '),
          active_ingredients_text: (m.active_ingredients || []).join(', '),
        });
        setModalOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading medication: ${err.message}`, 'danger');
    }
  };

  const openView = async (id) => {
    try {
      const res = await api.get(`/medications/${id}`);
      if (res.success && res.data) {
        setSelected(res.data);
        setViewModalOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading medication details: ${err.message}`, 'danger');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showAlert('Medication name is required', 'warning');
      return;
    }

    const payload = {
      name: form.name.trim(),
      generic_name: form.generic_name.trim() || null,
      dosage_forms: splitCommaList(form.dosage_forms_text),
      strengths: splitCommaList(form.strengths_text),
      active_ingredients: splitCommaList(form.active_ingredients_text),
      manufacturer: form.manufacturer.trim() || null,
      description: form.description.trim() || null,
    };

    setSaving(true);
    try {
      const res = editingId
        ? await api.put(`/medications/${editingId}`, payload)
        : await api.post('/medications', payload);

      if (res.success) {
        showAlert(res.message || 'Medication saved successfully', 'success');
        setModalOpen(false);
        loadAll();
      } else {
        showAlert(res.error || 'Failed to save medication', 'danger');
      }
    } catch (err) {
      showAlert(`Error saving medication: ${err.message}`, 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) return;
    try {
      const res = await api.delete(`/medications/${id}`);
      if (res.success) {
        showAlert(res.message || 'Medication deleted', 'success');
        loadAll();
      } else {
        showAlert(res.error || 'Failed to delete medication', 'danger');
      }
    } catch (err) {
      showAlert(`Error deleting medication: ${err.message}`, 'danger');
    }
  };

  return (
    <div className="container mt-4">
      <AlertMessage alert={alert} onDismiss={dismissAlert} />

      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="d-flex align-items-center gap-2">
            <Pill size={28} />
            <span>Medications</span>
          </h1>
          <p className="text-muted mb-0">Manage formulary, dosage forms, and strengths</p>
        </div>
        {isClinical && (
          <button type="button" className="btn btn-primary d-flex align-items-center gap-1" onClick={openAdd}>
            <Plus size={18} />
            <span>Add Medication</span>
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card bg-primary text-white">
            <div className="card-body">
              <div className="small">Total Medications</div>
              <h3 className="mb-0">{stats.total_medications ?? medications.length}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card bg-info text-white">
            <div className="card-body">
              <div className="small">Manufacturers</div>
              <h3 className="mb-0">{stats.total_manufacturers ?? manufacturers.length}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card bg-success text-white">
            <div className="card-body">
              <div className="small">With Generic Name</div>
              <h3 className="mb-0">{stats.with_generic ?? 0}</h3>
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
                  placeholder="Search by name, generic, manufacturer..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="col-md-3">
              <select
                className="form-select"
                value={formFilter}
                onChange={(e) => setFormFilter(e.target.value)}
              >
                <option value="">All Dosage Forms</option>
                {forms.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <select
                className="form-select"
                value={manufacturerFilter}
                onChange={(e) => setManufacturerFilter(e.target.value)}
              >
                <option value="">All Manufacturers</option>
                {manufacturers.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-2">
              <button
                type="button"
                className="btn btn-outline-secondary w-100 d-flex align-items-center justify-content-center gap-1"
                onClick={() => {
                  setSearch('');
                  setFormFilter('');
                  setManufacturerFilter('');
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
          <h5 className="mb-0">Medication Formulary</h5>
          <span className="badge bg-primary">{filtered.length} medications</span>
        </div>
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-5 text-muted">No medications found.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Generic Name</th>
                    <th>Forms</th>
                    <th>Strengths</th>
                    <th>Manufacturer</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <strong>{m.name}</strong>
                      </td>
                      <td>{m.generic_name || '—'}</td>
                      <td>
                        {(m.dosage_forms || []).map((f) => (
                          <span key={f} className="badge bg-secondary me-1">
                            {f}
                          </span>
                        ))}
                      </td>
                      <td>
                        {(m.strengths || []).map((s) => (
                          <span key={s} className="badge bg-info text-dark me-1">
                            {s}
                          </span>
                        ))}
                      </td>
                      <td>{m.manufacturer || '—'}</td>
                      <td>
                        <div className="btn-group btn-group-sm">
                          {isClinical && (
                            <button
                              type="button"
                              className="btn btn-outline-primary"
                              onClick={() => openEdit(m.id)}
                            >
                              <Pencil size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline-info"
                            onClick={() => openView(m.id)}
                          >
                            <Eye size={14} />
                          </button>
                          {isClinical && (
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              onClick={() => handleDelete(m.id, m.name)}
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
        title={editingId ? 'Edit Medication' : 'Add Medication'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="medicationForm" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Medication' : 'Save Medication'}
            </button>
          </>
        }
      >
        <form id="medicationForm" onSubmit={handleSave}>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label">Medication Name *</label>
              <input
                type="text"
                className="form-control"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Generic Name</label>
              <input
                type="text"
                className="form-control"
                value={form.generic_name}
                onChange={(e) => setForm((f) => ({ ...f, generic_name: e.target.value }))}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Manufacturer</label>
              <input
                type="text"
                className="form-control"
                value={form.manufacturer}
                onChange={(e) => setForm((f) => ({ ...f, manufacturer: e.target.value }))}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Dosage Forms (comma-separated)</label>
              <input
                type="text"
                className="form-control"
                placeholder="Tablet, Capsule, Syrup"
                value={form.dosage_forms_text}
                onChange={(e) => setForm((f) => ({ ...f, dosage_forms_text: e.target.value }))}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Strengths (comma-separated)</label>
              <input
                type="text"
                className="form-control"
                placeholder="250mg, 500mg"
                value={form.strengths_text}
                onChange={(e) => setForm((f) => ({ ...f, strengths_text: e.target.value }))}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Active Ingredients (comma-separated)</label>
              <input
                type="text"
                className="form-control"
                value={form.active_ingredients_text}
                onChange={(e) =>
                  setForm((f) => ({ ...f, active_ingredients_text: e.target.value }))
                }
              />
            </div>
            <div className="col-12">
              <label className="form-label">Description</label>
              <textarea
                className="form-control"
                rows={2}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        show={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        title="Medication Details"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setViewModalOpen(false)}>
            Close
          </button>
        }
      >
        {selected && (
          <div className="row g-2">
            <div className="col-6">
              <strong>Name:</strong> {selected.name}
            </div>
            <div className="col-6">
              <strong>Generic Name:</strong> {selected.generic_name || '—'}
            </div>
            <div className="col-6">
              <strong>Manufacturer:</strong> {selected.manufacturer || '—'}
            </div>
            <div className="col-12">
              <strong>Dosage Forms:</strong> {(selected.dosage_forms || []).join(', ') || '—'}
            </div>
            <div className="col-12">
              <strong>Strengths:</strong> {(selected.strengths || []).join(', ') || '—'}
            </div>
            <div className="col-12">
              <strong>Active Ingredients:</strong>{' '}
              {(selected.active_ingredients || []).join(', ') || '—'}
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
