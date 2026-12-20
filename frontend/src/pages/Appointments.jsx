import React, { useEffect, useState, useMemo } from 'react';
import { CalendarCheck, Plus, Search, Pencil, Eye, Trash2, RotateCcw } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import AlertMessage from '../components/AlertMessage';
import { useAlert } from '../hooks/useAlert';

const EMPTY_FORM = {
  patient_id: '',
  doctor_id: '',
  institution_id: '',
  appointment_date: '',
  type: '',
  status: 'scheduled',
  notes: '',
  diagnosis: '',
};

export default function Appointments() {
  const { isClinical } = useAuth();
  const { alert, showAlert, dismissAlert } = useAlert();

  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [stats, setStats] = useState({
    total_appointments: 0,
    upcoming: 0,
    completed: 0,
    today: 0,
  });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [patientFilter, setPatientFilter] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [apptRes, statsRes, patRes, docRes, instRes] = await Promise.allSettled([
        api.get('/appointments'),
        api.get('/appointments/stats/summary'),
        api.get('/patients'),
        api.get('/doctors'),
        api.get('/institutions'),
      ]);

      if (apptRes.status === 'fulfilled' && apptRes.value.success) {
        setAppointments(apptRes.value.data || []);
      }
      if (statsRes.status === 'fulfilled' && statsRes.value.success) {
        setStats(statsRes.value.data || {});
      }
      if (patRes.status === 'fulfilled' && patRes.value.success) {
        setPatients(patRes.value.data || []);
      }
      if (docRes.status === 'fulfilled' && docRes.value.success) {
        setDoctors(docRes.value.data || []);
      }
      if (instRes.status === 'fulfilled' && instRes.value.success) {
        setInstitutions(instRes.value.data || []);
      }
    } catch (err) {
      showAlert(`Error loading appointments: ${err.message}`, 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a) => {
      if (statusFilter && a.status !== statusFilter) return false;
      if (patientFilter && String(a.patient_id) !== String(patientFilter)) return false;
      if (doctorFilter && String(a.doctor_id) !== String(doctorFilter)) return false;
      if (q) {
        const hay = `${a.patient_first_name || ''} ${a.patient_last_name || ''} ${
          a.doctor_first_name || ''
        } ${a.doctor_last_name || ''} ${a.type || ''} ${a.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [appointments, search, statusFilter, patientFilter, doctorFilter]);

  const toLocalInputValue = (isoStr) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    const offset = d.getTimezoneOffset();
    const local = new Date(d.getTime() - offset * 60000);
    return local.toISOString().slice(0, 16);
  };

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = async (id) => {
    try {
      const res = await api.get(`/appointments/${id}`);
      if (res.success && res.data) {
        const a = res.data;
        setEditingId(id);
        setForm({
          patient_id: a.patient_id || '',
          doctor_id: a.doctor_id || '',
          institution_id: a.institution_id || '',
          appointment_date: toLocalInputValue(a.appointment_date),
          type: a.type || '',
          status: a.status || 'scheduled',
          notes: a.notes || '',
          diagnosis: a.diagnosis || '',
        });
        setModalOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading appointment: ${err.message}`, 'danger');
    }
  };

  const openView = async (id) => {
    try {
      const res = await api.get(`/appointments/${id}`);
      if (res.success && res.data) {
        setSelected(res.data);
        setViewModalOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading appointment details: ${err.message}`, 'danger');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.patient_id || !form.appointment_date) {
      showAlert('Patient and appointment date/time are required', 'warning');
      return;
    }

    const selectedDate = new Date(form.appointment_date);
    if (!editingId && form.status === 'scheduled' && selectedDate < new Date()) {
      showAlert('Cannot schedule appointment in the past', 'warning');
      return;
    }

    const payload = {
      patient_id: form.patient_id,
      doctor_id: form.doctor_id || null,
      institution_id: form.institution_id || null,
      appointment_date: selectedDate.toISOString(),
      type: form.type || null,
      status: form.status,
      notes: form.notes.trim() || null,
      diagnosis: form.diagnosis.trim() || null,
    };

    setSaving(true);
    try {
      const res = editingId
        ? await api.put(`/appointments/${editingId}`, payload)
        : await api.post('/appointments', payload);

      if (res.success) {
        showAlert(res.message || 'Appointment saved successfully', 'success');
        setModalOpen(false);
        loadAll();
      } else {
        showAlert(res.error || 'Failed to save appointment', 'danger');
      }
    } catch (err) {
      showAlert(`Error saving appointment: ${err.message}`, 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this appointment?')) return;
    try {
      const res = await api.delete(`/appointments/${id}`);
      if (res.success) {
        showAlert(res.message || 'Appointment deleted', 'success');
        loadAll();
      } else {
        showAlert(res.error || 'Failed to delete appointment', 'danger');
      }
    } catch (err) {
      showAlert(`Error deleting appointment: ${err.message}`, 'danger');
    }
  };

  const statusBadge = (status) => {
    switch (status) {
      case 'completed':
        return 'bg-success';
      case 'cancelled':
        return 'bg-danger';
      case 'no_show':
        return 'bg-warning text-dark';
      default:
        return 'bg-primary';
    }
  };

  return (
    <div className="container mt-4">
      <AlertMessage alert={alert} onDismiss={dismissAlert} />

      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="d-flex align-items-center gap-2">
            <CalendarCheck size={28} />
            <span>Appointments</span>
          </h1>
          <p className="text-muted mb-0">Schedule and track patient clinical visits</p>
        </div>
        {isClinical && (
          <button type="button" className="btn btn-primary d-flex align-items-center gap-1" onClick={openAdd}>
            <Plus size={18} />
            <span>Schedule Appointment</span>
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="card bg-primary text-white">
            <div className="card-body">
              <div className="small">Total Appointments</div>
              <h3 className="mb-0">{stats.total_appointments || 0}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-info text-white">
            <div className="card-body">
              <div className="small">Upcoming</div>
              <h3 className="mb-0">{stats.upcoming || 0}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-success text-white">
            <div className="card-body">
              <div className="small">Completed</div>
              <h3 className="mb-0">{stats.completed || 0}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card bg-warning text-white">
            <div className="card-body">
              <div className="small">Today</div>
              <h3 className="mb-0">{stats.today || 0}</h3>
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
                  placeholder="Search patient, doctor, type..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <div className="col-md-2">
              <select
                className="form-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="scheduled">Scheduled</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
                <option value="no_show">No Show</option>
              </select>
            </div>
            <div className="col-md-2">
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
              <select
                className="form-select"
                value={doctorFilter}
                onChange={(e) => setDoctorFilter(e.target.value)}
              >
                <option value="">All Doctors</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    Dr. {d.first_name} {d.last_name}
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
                  setDoctorFilter('');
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
          <h5 className="mb-0">Appointments List</h5>
          <span className="badge bg-primary">{filtered.length} appointments</span>
        </div>
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-5 text-muted">No appointments found.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Date & Time</th>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((a) => (
                    <tr key={a.id}>
                      <td>{new Date(a.appointment_date).toLocaleString()}</td>
                      <td>
                        <strong>
                          {a.patient_first_name} {a.patient_last_name}
                        </strong>
                      </td>
                      <td>
                        {a.doctor_first_name
                          ? `Dr. ${a.doctor_first_name} ${a.doctor_last_name}`
                          : 'Unassigned'}
                      </td>
                      <td>{a.type || 'General'}</td>
                      <td>
                        <span className={`badge ${statusBadge(a.status)}`}>{a.status}</span>
                      </td>
                      <td>
                        <div className="btn-group btn-group-sm">
                          {isClinical && (
                            <button
                              type="button"
                              className="btn btn-outline-primary"
                              title="Edit"
                              onClick={() => openEdit(a.id)}
                            >
                              <Pencil size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline-info"
                            title="View"
                            onClick={() => openView(a.id)}
                          >
                            <Eye size={14} />
                          </button>
                          {isClinical && (
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              title="Delete"
                              onClick={() => handleDelete(a.id)}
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
        title={editingId ? 'Edit Appointment' : 'Schedule Appointment'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="appointmentForm" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Appointment' : 'Save Appointment'}
            </button>
          </>
        }
      >
        <form id="appointmentForm" onSubmit={handleSave}>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label">Patient *</label>
              <select
                className="form-select"
                value={form.patient_id}
                onChange={(e) => setForm((f) => ({ ...f, patient_id: e.target.value }))}
                required
              >
                <option value="">Select Patient</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.first_name} {p.last_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label">Doctor</label>
              <select
                className="form-select"
                value={form.doctor_id}
                onChange={(e) => setForm((f) => ({ ...f, doctor_id: e.target.value }))}
              >
                <option value="">Select Doctor</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    Dr. {d.first_name} {d.last_name}
                    {d.specialty ? ` - ${d.specialty}` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label">Institution</label>
              <select
                className="form-select"
                value={form.institution_id}
                onChange={(e) => setForm((f) => ({ ...f, institution_id: e.target.value }))}
              >
                <option value="">Select Institution</option>
                {institutions.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label">Date & Time *</label>
              <input
                type="datetime-local"
                className="form-control"
                value={form.appointment_date}
                onChange={(e) => setForm((f) => ({ ...f, appointment_date: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Appointment Type</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g., Consultation, Follow-up"
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Status</label>
              <select
                className="form-select"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                <option value="scheduled">Scheduled</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
                <option value="no_show">No Show</option>
              </select>
            </div>
            <div className="col-12">
              <label className="form-label">Notes</label>
              <textarea
                className="form-control"
                rows={2}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>
            {form.status === 'completed' && (
              <div className="col-12">
                <label className="form-label">Diagnosis</label>
                <textarea
                  className="form-control"
                  rows={2}
                  value={form.diagnosis}
                  onChange={(e) => setForm((f) => ({ ...f, diagnosis: e.target.value }))}
                />
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        show={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        title="Appointment Details"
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
              <strong>Doctor:</strong>{' '}
              {selected.doctor_first_name
                ? `Dr. ${selected.doctor_first_name} ${selected.doctor_last_name}`
                : 'Unassigned'}
            </div>
            <div className="col-6">
              <strong>Date:</strong> {new Date(selected.appointment_date).toLocaleString()}
            </div>
            <div className="col-6">
              <strong>Status:</strong> {selected.status}
            </div>
            <div className="col-6">
              <strong>Type:</strong> {selected.type || 'General'}
            </div>
            <div className="col-12">
              <strong>Notes:</strong> {selected.notes || 'None'}
            </div>
            {selected.diagnosis && (
              <div className="col-12">
                <strong>Diagnosis:</strong> {selected.diagnosis}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
