import React, { useEffect, useState, useMemo } from 'react';
import { UserCheck, Plus, Search, Pencil, Eye, Trash2, RotateCcw } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import AlertMessage from '../components/AlertMessage';
import { useAlert } from '../hooks/useAlert';

const EMPTY_FORM = {
  first_name: '',
  last_name: '',
  specialty: '',
  license_number: '',
  phone: '',
  email: '',
  institution_ids: [],
};

export default function Doctors() {
  const { isAdmin } = useAuth();
  const { alert, showAlert, dismissAlert } = useAlert();

  const [doctors, setDoctors] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadDoctors = async () => {
    setLoading(true);
    try {
      const res = await api.get('/doctors');
      if (res.success) {
        setDoctors(res.data || []);
      } else {
        showAlert(res.error || 'Failed to load doctors', 'danger');
      }
    } catch (err) {
      showAlert(`Error loading doctors: ${err.message}`, 'danger');
    } finally {
      setLoading(false);
    }
  };

  const loadInstitutions = async () => {
    try {
      const res = await api.get('/doctors/institutions/available');
      if (res.success) setInstitutions(res.data || []);
    } catch {
      // Optional
    }
  };

  useEffect(() => {
    loadDoctors();
    loadInstitutions();
  }, []);

  const specialties = useMemo(() => {
    return [...new Set(doctors.map((d) => d.specialty).filter((s) => s && s.trim()))].sort((a, b) =>
      a.localeCompare(b)
    );
  }, [doctors]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return doctors.filter((d) => {
      if (specialtyFilter && d.specialty !== specialtyFilter) return false;
      if (q) {
        const hay = `${d.first_name} ${d.last_name} ${d.specialty || ''} ${d.email || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [doctors, search, specialtyFilter]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = async (id) => {
    try {
      const res = await api.get(`/doctors/${id}`);
      if (res.success && res.data) {
        const d = res.data;
        setEditingId(id);
        setForm({
          first_name: d.first_name || '',
          last_name: d.last_name || '',
          specialty: d.specialty || '',
          license_number: d.license_number || '',
          phone: d.phone || '',
          email: d.email || '',
          institution_ids: (d.institutions || []).map((i) => String(i.id || i)),
        });
        setModalOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading doctor: ${err.message}`, 'danger');
    }
  };

  const openView = async (id) => {
    try {
      const res = await api.get(`/doctors/${id}`);
      if (res.success && res.data) {
        setSelectedDoctor(res.data);
        setViewModalOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading doctor details: ${err.message}`, 'danger');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.first_name.trim() || !form.last_name.trim()) {
      showAlert('First name and last name are required', 'warning');
      return;
    }

    const payload = {
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      specialty: form.specialty.trim() || null,
      license_number: form.license_number.trim() || null,
      phone: form.phone.trim() || null,
      email: form.email.trim() || null,
      institution_ids: form.institution_ids,
    };

    setSaving(true);
    try {
      const res = editingId
        ? await api.put(`/doctors/${editingId}`, payload)
        : await api.post('/doctors', payload);

      if (res.success) {
        showAlert(res.message || 'Doctor saved successfully', 'success');
        setModalOpen(false);
        loadDoctors();
      } else {
        showAlert(res.error || 'Failed to save doctor', 'danger');
      }
    } catch (err) {
      showAlert(`Error saving doctor: ${err.message}`, 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete Dr. ${name}?`)) return;
    try {
      const res = await api.delete(`/doctors/${id}`);
      if (res.success) {
        showAlert(res.message || 'Doctor deleted', 'success');
        loadDoctors();
      } else {
        showAlert(res.error || 'Failed to delete doctor', 'danger');
      }
    } catch (err) {
      showAlert(`Error deleting doctor: ${err.message}`, 'danger');
    }
  };

  return (
    <div className="container mt-4">
      <AlertMessage alert={alert} onDismiss={dismissAlert} />

      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="d-flex align-items-center gap-2">
            <UserCheck size={28} />
            <span>{isAdmin ? 'Doctors' : 'Physician & Specialist Directory'}</span>
          </h1>
          <p className="text-muted mb-0">Manage physicians, specialties, and affiliations</p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-primary d-flex align-items-center gap-1" onClick={openAdd}>
            <Plus size={18} />
            <span>Add Doctor</span>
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
                  placeholder="Search by name, specialty, or email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="col-md-4">
              <select
                className="form-select"
                value={specialtyFilter}
                onChange={(e) => setSpecialtyFilter(e.target.value)}
              >
                <option value="">All Specialties</option>
                {specialties.map((s) => (
                  <option key={s} value={s}>
                    {s}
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
                  setSpecialtyFilter('');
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
          <h5 className="mb-0">Medical Staff</h5>
          <span className="badge bg-primary">{filtered.length} doctors</span>
        </div>
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-5 text-muted">No doctors found.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Specialty</th>
                    <th>License #</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <strong>
                          Dr. {d.first_name} {d.last_name}
                        </strong>
                      </td>
                      <td>
                        <span className="badge bg-info text-dark">{d.specialty || 'General'}</span>
                      </td>
                      <td>{d.license_number || '—'}</td>
                      <td>{d.phone ? <a href={`tel:${d.phone}`}>{d.phone}</a> : '—'}</td>
                      <td>{d.email ? <a href={`mailto:${d.email}`}>{d.email}</a> : '—'}</td>
                      <td>
                        <div className="btn-group btn-group-sm">
                          {isAdmin && (
                            <button
                              type="button"
                              className="btn btn-outline-primary"
                              title="Edit"
                              onClick={() => openEdit(d.id)}
                            >
                              <Pencil size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline-info"
                            title="View Details"
                            onClick={() => openView(d.id)}
                          >
                            <Eye size={14} />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              title="Delete"
                              onClick={() => handleDelete(d.id, `${d.first_name} ${d.last_name}`)}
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
        title={editingId ? 'Edit Doctor' : 'Add Doctor'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="doctorForm" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Doctor' : 'Save Doctor'}
            </button>
          </>
        }
      >
        <form id="doctorForm" onSubmit={handleSave}>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label">First Name *</label>
              <input
                type="text"
                className="form-control"
                value={form.first_name}
                onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Last Name *</label>
              <input
                type="text"
                className="form-control"
                value={form.last_name}
                onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Specialty</label>
              <input
                type="text"
                className="form-control"
                value={form.specialty}
                onChange={(e) => setForm((f) => ({ ...f, specialty: e.target.value }))}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">License Number</label>
              <input
                type="text"
                className="form-control"
                value={form.license_number}
                onChange={(e) => setForm((f) => ({ ...f, license_number: e.target.value }))}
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
              <label className="form-label">Institutions (Hold Ctrl/Cmd to select multiple)</label>
              <select
                multiple
                className="form-select"
                value={form.institution_ids}
                onChange={(e) => {
                  const selected = Array.from(e.target.selectedOptions).map((o) => o.value);
                  setForm((f) => ({ ...f, institution_ids: selected }));
                }}
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.type || 'Unknown'})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        show={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        title="Doctor Details"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setViewModalOpen(false)}>
            Close
          </button>
        }
      >
        {selectedDoctor && (
          <div className="row g-2">
            <div className="col-6">
              <strong>Name:</strong> Dr. {selectedDoctor.first_name} {selectedDoctor.last_name}
            </div>
            <div className="col-6">
              <strong>Specialty:</strong> {selectedDoctor.specialty || 'General'}
            </div>
            <div className="col-6">
              <strong>License #:</strong> {selectedDoctor.license_number || 'Not provided'}
            </div>
            <div className="col-6">
              <strong>Phone:</strong> {selectedDoctor.phone || 'Not provided'}
            </div>
            <div className="col-12">
              <strong>Email:</strong> {selectedDoctor.email || 'Not provided'}
            </div>
            {selectedDoctor.institutions?.length > 0 && (
              <div className="col-12 mt-2">
                <strong>Affiliated Institutions:</strong>
                <ul className="mb-0 mt-1">
                  {selectedDoctor.institutions.map((inst) => (
                    <li key={inst.id || inst}>{inst.name || inst}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
