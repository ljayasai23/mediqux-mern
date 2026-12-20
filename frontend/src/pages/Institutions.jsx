import React, { useEffect, useState, useMemo } from 'react';
import { Building2, Plus, Search, Pencil, Eye, Trash2, RotateCcw } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import AlertMessage from '../components/AlertMessage';
import { useAlert } from '../hooks/useAlert';

const EMPTY_FORM = {
  name: '',
  type: '',
  address: '',
  phone: '',
  email: '',
  website: '',
};

export default function Institutions() {
  const { isAdmin } = useAuth();
  const { alert, showAlert, dismissAlert } = useAlert();

  const [institutions, setInstitutions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadInstitutions = async () => {
    setLoading(true);
    try {
      const res = await api.get('/institutions');
      if (res.success) {
        setInstitutions(res.data || []);
      } else {
        showAlert(res.error || 'Failed to load institutions', 'danger');
      }
    } catch (err) {
      showAlert(`Error loading institutions: ${err.message}`, 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInstitutions();
  }, []);

  const types = useMemo(() => {
    return [...new Set(institutions.map((i) => i.type).filter((t) => t && t.trim()))].sort((a, b) =>
      a.localeCompare(b)
    );
  }, [institutions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return institutions.filter((i) => {
      if (typeFilter && i.type !== typeFilter) return false;
      if (q) {
        const hay = `${i.name} ${i.type || ''} ${i.address || ''} ${i.email || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [institutions, search, typeFilter]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = async (id) => {
    try {
      const res = await api.get(`/institutions/${id}`);
      if (res.success && res.data) {
        const i = res.data;
        setEditingId(id);
        setForm({
          name: i.name || '',
          type: i.type || '',
          address: i.address || '',
          phone: i.phone || '',
          email: i.email || '',
          website: i.website || '',
        });
        setModalOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading institution: ${err.message}`, 'danger');
    }
  };

  const openView = async (id) => {
    try {
      const res = await api.get(`/institutions/${id}`);
      if (res.success && res.data) {
        setSelected(res.data);
        setViewModalOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading institution details: ${err.message}`, 'danger');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showAlert('Institution name is required', 'warning');
      return;
    }

    const payload = {
      name: form.name.trim(),
      type: form.type.trim() || null,
      address: form.address.trim() || null,
      phone: form.phone.trim() || null,
      email: form.email.trim() || null,
      website: form.website.trim() || null,
    };

    setSaving(true);
    try {
      const res = editingId
        ? await api.put(`/institutions/${editingId}`, payload)
        : await api.post('/institutions', payload);

      if (res.success) {
        showAlert(res.message || 'Institution saved successfully', 'success');
        setModalOpen(false);
        loadInstitutions();
      } else {
        showAlert(res.error || 'Failed to save institution', 'danger');
      }
    } catch (err) {
      showAlert(`Error saving institution: ${err.message}`, 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) return;
    try {
      const res = await api.delete(`/institutions/${id}`);
      if (res.success) {
        showAlert(res.message || 'Institution deleted', 'success');
        loadInstitutions();
      } else {
        showAlert(res.error || 'Failed to delete institution', 'danger');
      }
    } catch (err) {
      showAlert(`Error deleting institution: ${err.message}`, 'danger');
    }
  };

  return (
    <div className="container mt-4">
      <AlertMessage alert={alert} onDismiss={dismissAlert} />

      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="d-flex align-items-center gap-2">
            <Building2 size={28} />
            <span>Institutions</span>
          </h1>
          <p className="text-muted mb-0">Manage hospitals, clinics, and diagnostic facilities</p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-primary d-flex align-items-center gap-1" onClick={openAdd}>
            <Plus size={18} />
            <span>Add Institution</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-3">
            <div className="col-md-6">
              <div className="input-group">
                <span className="input-group-text">
                  <Search size={16} />
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search by name, address, or email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="col-md-4">
              <select
                className="form-select"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="">All Types</option>
                {types.map((t) => (
                  <option key={t} value={t}>
                    {t}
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
                  setTypeFilter('');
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
          <h5 className="mb-0">Healthcare Facilities</h5>
          <span className="badge bg-primary">{filtered.length} institutions</span>
        </div>
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-5 text-muted">No institutions found.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Type</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Website</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((i) => (
                    <tr key={i.id}>
                      <td>
                        <strong>{i.name}</strong>
                      </td>
                      <td>
                        <span className="badge bg-secondary">{i.type || 'Facility'}</span>
                      </td>
                      <td>{i.phone ? <a href={`tel:${i.phone}`}>{i.phone}</a> : '—'}</td>
                      <td>{i.email ? <a href={`mailto:${i.email}`}>{i.email}</a> : '—'}</td>
                      <td>
                        {i.website ? (
                          <a href={i.website} target="_blank" rel="noreferrer">
                            {i.website}
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <div className="btn-group btn-group-sm">
                          {isAdmin && (
                            <button
                              type="button"
                              className="btn btn-outline-primary"
                              title="Edit"
                              onClick={() => openEdit(i.id)}
                            >
                              <Pencil size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline-info"
                            title="View"
                            onClick={() => openView(i.id)}
                          >
                            <Eye size={14} />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              title="Delete"
                              onClick={() => handleDelete(i.id, i.name)}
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
        title={editingId ? 'Edit Institution' : 'Add Institution'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="institutionForm" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Institution' : 'Save Institution'}
            </button>
          </>
        }
      >
        <form id="institutionForm" onSubmit={handleSave}>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label">Name *</label>
              <input
                type="text"
                className="form-control"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Type</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g., Hospital, Clinic, Lab"
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Phone</label>
              <input
                type="text"
                className="form-control"
                value={form.phone}
                onChange={(e) =>
                  setForm((f) => ({ ...f, phone: e.target.value.replace(/[^0-9+\s-]/g, '') }))
                }
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Email</label>
              <input
                type="email"
                className="form-control"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              />
            </div>
            <div className="col-12">
              <label className="form-label">Website</label>
              <input
                type="url"
                className="form-control"
                placeholder="https://example.org"
                value={form.website}
                onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
              />
            </div>
            <div className="col-12">
              <label className="form-label">Address</label>
              <textarea
                className="form-control"
                rows={2}
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        show={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        title="Institution Details"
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
              <strong>Type:</strong> {selected.type || 'Not specified'}
            </div>
            <div className="col-6">
              <strong>Phone:</strong> {selected.phone || 'Not provided'}
            </div>
            <div className="col-6">
              <strong>Email:</strong> {selected.email || 'Not provided'}
            </div>
            <div className="col-12">
              <strong>Website:</strong> {selected.website || 'Not provided'}
            </div>
            <div className="col-12">
              <strong>Address:</strong> {selected.address || 'Not provided'}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
