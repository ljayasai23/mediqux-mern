import React, { useEffect, useState, useMemo } from 'react';
import { Users, Plus, Search, Pencil, Eye, Trash2, RotateCcw } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import AlertMessage from '../components/AlertMessage';
import { useAlert } from '../hooks/useAlert';

const EMPTY_FORM = {
  first_name: '',
  last_name: '',
  date_of_birth: '',
  gender: '',
  phone: '',
  email: '',
  address: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
};

export default function Patients() {
  const { isAdmin, isClinical } = useAuth();
  const { alert, showAlert, dismissAlert } = useAlert();

  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadPatients = async () => {
    setLoading(true);
    try {
      const res = await api.get('/patients');
      if (res.success) {
        setPatients(res.data || []);
      } else {
        showAlert(res.error || 'Failed to load patients', 'danger');
      }
    } catch (err) {
      showAlert(`Error loading patients: ${err.message}`, 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients.filter((p) => {
      if (genderFilter && p.gender !== genderFilter) return false;
      if (q) {
        const hay = `${p.first_name} ${p.last_name} ${p.email || ''} ${p.phone || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [patients, search, genderFilter]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = async (id) => {
    try {
      const res = await api.get(`/patients/${id}`);
      if (res.success && res.data) {
        const p = res.data;
        setEditingId(id);
        setForm({
          first_name: p.first_name || '',
          last_name: p.last_name || '',
          date_of_birth: p.date_of_birth ? p.date_of_birth.split('T')[0] : '',
          gender: p.gender || '',
          phone: p.phone || '',
          email: p.email || '',
          address: p.address || '',
          emergency_contact_name: p.emergency_contact_name || '',
          emergency_contact_phone: p.emergency_contact_phone || '',
        });
        setModalOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading patient: ${err.message}`, 'danger');
    }
  };

  const openView = async (id) => {
    try {
      const res = await api.get(`/patients/${id}`);
      if (res.success && res.data) {
        setSelectedPatient(res.data);
        setViewModalOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading patient details: ${err.message}`, 'danger');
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
      date_of_birth: form.date_of_birth || null,
      gender: form.gender || null,
      phone: form.phone.trim() || null,
      email: form.email.trim() || null,
      address: form.address.trim() || null,
      emergency_contact_name: form.emergency_contact_name.trim() || null,
      emergency_contact_phone: form.emergency_contact_phone.trim() || null,
    };

    setSaving(true);
    try {
      const res = editingId
        ? await api.put(`/patients/${editingId}`, payload)
        : await api.post('/patients', payload);

      if (res.success) {
        showAlert(res.message || 'Patient saved successfully', 'success');
        setModalOpen(false);
        loadPatients();
      } else {
        showAlert(res.error || 'Failed to save patient', 'danger');
      }
    } catch (err) {
      showAlert(`Error saving patient: ${err.message}`, 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete patient "${name}"?`)) return;
    try {
      const res = await api.delete(`/patients/${id}`);
      if (res.success) {
        showAlert(res.message || 'Patient deleted', 'success');
        loadPatients();
      } else {
        showAlert(res.error || 'Failed to delete patient', 'danger');
      }
    } catch (err) {
      showAlert(`Error deleting patient: ${err.message}`, 'danger');
    }
  };

  const formatDob = (dob) => {
    if (!dob) return 'Not specified';
    const d = new Date(dob);
    return `${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`;
  };

  return (
    <div className="container mt-4">
      <AlertMessage alert={alert} onDismiss={dismissAlert} />

      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="d-flex align-items-center gap-2">
            <Users size={28} />
            <span>Patients</span>
          </h1>
          <p className="text-muted mb-0">Manage patient records and demographics</p>
        </div>
        {isClinical && (
          <button type="button" className="btn btn-primary d-flex align-items-center gap-1" onClick={openAdd}>
            <Plus size={18} />
            <span>Add Patient</span>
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
                  placeholder="Search by name, email, or phone..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="col-md-4">
              <select
                className="form-select"
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value)}
              >
                <option value="">All Genders</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="col-md-2">
              <button
                type="button"
                className="btn btn-outline-secondary w-100 d-flex align-items-center justify-content-center gap-1"
                onClick={() => {
                  setSearch('');
                  setGenderFilter('');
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
          <h5 className="mb-0">Patient Directory</h5>
          <span className="badge bg-primary">{filtered.length} patients</span>
        </div>
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-5 text-muted">No patients found.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Date of Birth</th>
                    <th>Gender</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <strong>
                          {p.first_name} {p.last_name}
                        </strong>
                      </td>
                      <td>{formatDob(p.date_of_birth)}</td>
                      <td>
                        <span className="badge bg-secondary">{p.gender || 'Not specified'}</span>
                      </td>
                      <td>{p.phone ? <a href={`tel:${p.phone}`}>{p.phone}</a> : 'Not provided'}</td>
                      <td>{p.email ? <a href={`mailto:${p.email}`}>{p.email}</a> : 'Not provided'}</td>
                      <td>
                        <div className="btn-group btn-group-sm">
                          {isAdmin && (
                            <button
                              type="button"
                              className="btn btn-outline-primary"
                              title="Edit"
                              onClick={() => openEdit(p.id)}
                            >
                              <Pencil size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline-info"
                            title="View Details"
                            onClick={() => openView(p.id)}
                          >
                            <Eye size={14} />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              title="Delete"
                              onClick={() => handleDelete(p.id, `${p.first_name} ${p.last_name}`)}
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
        title={editingId ? 'Edit Patient' : 'Add Patient'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="patientForm" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Patient' : 'Save Patient'}
            </button>
          </>
        }
      >
        <form id="patientForm" onSubmit={handleSave}>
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
              <label className="form-label">Date of Birth</label>
              <input
                type="date"
                className="form-control"
                value={form.date_of_birth}
                onChange={(e) => setForm((f) => ({ ...f, date_of_birth: e.target.value }))}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Gender</label>
              <select
                className="form-select"
                value={form.gender}
                onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}
              >
                <option value="">Select Gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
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
              <label className="form-label">Address</label>
              <textarea
                className="form-control"
                rows={2}
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Emergency Contact Name</label>
              <input
                type="text"
                className="form-control"
                value={form.emergency_contact_name}
                onChange={(e) => setForm((f) => ({ ...f, emergency_contact_name: e.target.value }))}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Emergency Contact Phone</label>
              <input
                type="text"
                className="form-control"
                value={form.emergency_contact_phone}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    emergency_contact_phone: e.target.value.replace(/[^0-9+\s-]/g, ''),
                  }))
                }
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        show={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        title="Patient Details"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setViewModalOpen(false)}>
            Close
          </button>
        }
      >
        {selectedPatient && (
          <div className="row g-2">
            <div className="col-6">
              <strong>Name:</strong> {selectedPatient.first_name} {selectedPatient.last_name}
            </div>
            <div className="col-6">
              <strong>DOB:</strong> {formatDob(selectedPatient.date_of_birth)}
            </div>
            <div className="col-6">
              <strong>Gender:</strong> {selectedPatient.gender || 'Not specified'}
            </div>
            <div className="col-6">
              <strong>Phone:</strong> {selectedPatient.phone || 'Not provided'}
            </div>
            <div className="col-6">
              <strong>Email:</strong> {selectedPatient.email || 'Not provided'}
            </div>
            <div className="col-12">
              <strong>Address:</strong> {selectedPatient.address || 'Not provided'}
            </div>
            <div className="col-6">
              <strong>Emergency Contact:</strong>{' '}
              {selectedPatient.emergency_contact_name || 'Not provided'}
            </div>
            <div className="col-6">
              <strong>Emergency Phone:</strong>{' '}
              {selectedPatient.emergency_contact_phone || 'Not provided'}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
