import React, { useEffect, useState, useMemo } from 'react';
import { FileSpreadsheet, Plus, Search, Pencil, Eye, Trash2, RotateCcw } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import AlertMessage from '../components/AlertMessage';
import { useAlert } from '../hooks/useAlert';

const EMPTY_FORM = {
  appointment_id: '',
  medication_id: '',
  dosage: '',
  frequency: '',
  duration: '',
  instructions: '',
  status: 'active',
};

export default function Prescriptions() {
  const { isClinical } = useAuth();
  const { alert, showAlert, dismissAlert } = useAlert();

  const [prescriptions, setPrescriptions] = useState([]);
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [medications, setMedications] = useState([]);
  const [stats, setStats] = useState({
    total_prescriptions: 0,
    active: 0,
    completed: 0,
    discontinued: 0,
  });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [patientFilter, setPatientFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rxRes, statsRes, patRes, apptRes, medRes] = await Promise.allSettled([
        api.get('/prescriptions'),
        api.get('/prescriptions/stats/summary'),
        api.get('/patients'),
        api.get('/appointments'),
        api.get('/medications'),
      ]);

      if (rxRes.status === 'fulfilled' && rxRes.value.success) {
        setPrescriptions(rxRes.value.data || []);
      }
      if (statsRes.status === 'fulfilled' && statsRes.value.success) {
        setStats(statsRes.value.data || {});
      }
      if (patRes.status === 'fulfilled' && patRes.value.success) {
        setPatients(patRes.value.data || []);
      }
      if (apptRes.status === 'fulfilled' && apptRes.value.success) {
        setAppointments(apptRes.value.data || []);
      }
      if (medRes.status === 'fulfilled' && medRes.value.success) {
        setMedications(medRes.value.data || []);
      }
    } catch (err) {
      showAlert(`Error loading prescriptions: ${err.message}`, 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return prescriptions.filter((rx) => {
      if (statusFilter && rx.status !== statusFilter) return false;
      if (patientFilter && String(rx.patient_id) !== String(patientFilter)) return false;
      if (q) {
        const hay = `${rx.medication_name || ''} ${rx.patient_first_name || ''} ${
          rx.patient_last_name || ''
        } ${rx.dosage || ''} ${rx.frequency || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [prescriptions, search, statusFilter, patientFilter]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = async (id) => {
    try {
      const res = await api.get(`/prescriptions/${id}`);
      if (res.success && res.data) {
        const rx = res.data;
        setEditingId(id);
        setForm({
          appointment_id: rx.appointment_id || '',
          medication_id: rx.medication_id || '',
          dosage: rx.dosage || '',
          frequency: rx.frequency || '',
          duration: rx.duration || '',
          instructions: rx.instructions || '',
          status: rx.status || 'active',
        });
        setModalOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading prescription: ${err.message}`, 'danger');
    }
  };

  const openView = async (id) => {
    try {
      const res = await api.get(`/prescriptions/${id}`);
      if (res.success && res.data) {
        setSelected(res.data);
        setViewModalOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading prescription details: ${err.message}`, 'danger');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.appointment_id || !form.medication_id || !form.dosage.trim() || !form.frequency || !form.duration.trim()) {
      showAlert('Please fill in all required prescription fields', 'warning');
      return;
    }

    const payload = {
      appointment_id: form.appointment_id,
      medication_id: form.medication_id,
      dosage: form.dosage.trim(),
      frequency: form.frequency.trim(),
      duration: form.duration.trim(),
      instructions: form.instructions.trim() || null,
      status: form.status,
    };

    setSaving(true);
    try {
      const res = editingId
        ? await api.put(`/prescriptions/${editingId}`, payload)
        : await api.post('/prescriptions', payload);

      if (res.success) {
        showAlert(res.message || 'Prescription saved successfully', 'success');
        setModalOpen(false);
        loadAll();
      } else {
        showAlert(res.error || 'Failed to save prescription', 'danger');
      }
    } catch (err) {
      showAlert(`Error saving prescription: ${err.message}`, 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this prescription?')) return;
    try {
      const res = await api.delete(`/prescriptions/${id}`);
      if (res.success) {
        showAlert(res.message || 'Prescription deleted', 'success');
        loadAll();
      } else {
        showAlert(res.error || 'Failed to delete prescription', 'danger');
      }
    } catch (err) {
      showAlert(`Error deleting prescription: ${err.message}`, 'danger');
    }
  };

  const statusBadge = (status) => {
    switch (status) {
      case 'active':
        return 'bg-success';
      case 'completed':
        return 'bg-info text-dark';
      case 'discontinued':
        return 'bg-danger';
      default:
        return 'bg-secondary';
    }
  };

  return (
    <div className="container mt-4">
      <AlertMessage alert={alert} onDismiss={dismissAlert} />

      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="d-flex align-items-center gap-2">
            <FileSpreadsheet size={28} />
            <span>Prescriptions</span>
          </h1>
          <p className="text-muted mb-0">Manage patient medication orders and dosages</p>
        </div>
        {isClinical && (
          <button type="button" className="btn btn-primary d-flex align-items-center gap-1" onClick={openAdd}>
            <Plus size={18} />
            <span>Add Prescription</span>
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="card bg-primary text-white">
            <div className="card-body">
              <div className="small">Total Prescriptions</div>
              <h3 className="mb-0">{stats.total_prescriptions ?? prescriptions.length}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-success text-white">
            <div className="card-body">
              <div className="small">Active</div>
              <h3 className="mb-0">{stats.active ?? 0}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-info text-white">
            <div className="card-body">
              <div className="small">Completed</div>
              <h3 className="mb-0">{stats.completed ?? 0}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-danger text-white">
            <div className="card-body">
              <div className="small">Discontinued</div>
              <h3 className="mb-0">{stats.discontinued ?? 0}</h3>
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
                  placeholder="Search medication or patient..."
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
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="discontinued">Discontinued</option>
              </select>
            </div>
            <div className="col-md-3">
              <select
                className="form-select"
                value={patientFilter}
                onChange={(e) => setPatientFilter(e.target.value)}
              >
                <option value="">All Patients</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.first_name} {p.last_name}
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
                  setStatusFilter('');
                  setPatientFilter('');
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
          <h5 className="mb-0">Prescription Records</h5>
          <span className="badge bg-primary">{filtered.length} prescriptions</span>
        </div>
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-5 text-muted">No prescriptions found.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Medication</th>
                    <th>Dosage</th>
                    <th>Frequency</th>
                    <th>Duration</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((rx) => (
                    <tr key={rx.id}>
                      <td>
                        <strong>
                          {rx.patient_first_name} {rx.patient_last_name}
                        </strong>
                      </td>
                      <td>{rx.medication_name || 'Medication'}</td>
                      <td>{rx.dosage}</td>
                      <td>{rx.frequency}</td>
                      <td>{rx.duration}</td>
                      <td>
                        <span className={`badge ${statusBadge(rx.status)}`}>{rx.status}</span>
                      </td>
                      <td>
                        <div className="btn-group btn-group-sm">
                          {isClinical && (
                            <button
                              type="button"
                              className="btn btn-outline-primary"
                              onClick={() => openEdit(rx.id)}
                            >
                              <Pencil size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline-info"
                            onClick={() => openView(rx.id)}
                          >
                            <Eye size={14} />
                          </button>
                          {isClinical && (
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              onClick={() => handleDelete(rx.id)}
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
        title={editingId ? 'Edit Prescription' : 'New Prescription'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="rxForm" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Prescription' : 'Save Prescription'}
            </button>
          </>
        }
      >
        <form id="rxForm" onSubmit={handleSave}>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label">Appointment *</label>
              <select
                className="form-select"
                value={form.appointment_id}
                onChange={(e) => setForm((f) => ({ ...f, appointment_id: e.target.value }))}
                required
              >
                <option value="">Select Appointment</option>
                {appointments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.patient_first_name} {a.patient_last_name} —{' '}
                    {new Date(a.appointment_date).toLocaleDateString()}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label">Medication *</label>
              <select
                className="form-select"
                value={form.medication_id}
                onChange={(e) => setForm((f) => ({ ...f, medication_id: e.target.value }))}
                required
              >
                <option value="">Select Medication</option>
                {medications.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.generic_name ? `(${m.generic_name})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Dosage *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g., 500mg"
                value={form.dosage}
                onChange={(e) => setForm((f) => ({ ...f, dosage: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-4">
              <label className="form-label">Frequency *</label>
              <select
                className="form-select"
                value={form.frequency}
                onChange={(e) => setForm((f) => ({ ...f, frequency: e.target.value }))}
                required
              >
                <option value="">Select Frequency</option>
                <option value="Once daily">Once daily</option>
                <option value="Twice daily">Twice daily</option>
                <option value="Three times daily">Three times daily</option>
                <option value="Four times daily">Four times daily</option>
                <option value="Every 8 hours">Every 8 hours</option>
                <option value="As needed">As needed</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Duration *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g., 7 days, 30 days"
                value={form.duration}
                onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Status</label>
              <select
                className="form-select"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="discontinued">Discontinued</option>
              </select>
            </div>
            <div className="col-12">
              <label className="form-label">Instructions</label>
              <textarea
                className="form-control"
                rows={2}
                value={form.instructions}
                onChange={(e) => setForm((f) => ({ ...f, instructions: e.target.value }))}
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        show={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        title="Prescription Details"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setViewModalOpen(false)}>
            Close
          </button>
        }
      >
        {selected && (
          <div className="row g-2">
            <div className="col-6">
              <strong>Patient:</strong> {selected.patient_first_name} {selected.patient_last_name}
            </div>
            <div className="col-6">
              <strong>Medication:</strong> {selected.medication_name}
            </div>
            <div className="col-4">
              <strong>Dosage:</strong> {selected.dosage}
            </div>
            <div className="col-4">
              <strong>Frequency:</strong> {selected.frequency}
            </div>
            <div className="col-4">
              <strong>Duration:</strong> {selected.duration}
            </div>
            <div className="col-6">
              <strong>Status:</strong> {selected.status}
            </div>
            <div className="col-12">
              <strong>Instructions:</strong> {selected.instructions || 'None'}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
