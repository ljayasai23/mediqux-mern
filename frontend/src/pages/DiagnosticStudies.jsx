import React, { useEffect, useState, useMemo } from 'react';
import { Activity, Plus, Search, Pencil, Eye, Trash2, RotateCcw, Paperclip } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import AlertMessage from '../components/AlertMessage';
import { useAlert } from '../hooks/useAlert';

const EMPTY_FORM = {
  patient_id: '',
  study_type: '',
  study_date: '',
  body_region: '',
  ordering_physician_id: '',
  performing_physician_id: '',
  institution_id: '',
  clinical_indication: '',
  findings: '',
  conclusion: '',
  notes: '',
};

export default function DiagnosticStudies() {
  const { isClinical } = useAuth();
  const { alert, showAlert, dismissAlert } = useAlert();

  const [studies, setStudies] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [stats, setStats] = useState({ total_studies: 0, this_month: 0, unique_patients: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [patientFilter, setPatientFilter] = useState('');
  const [studyTypeFilter, setStudyTypeFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [file, setFile] = useState(null);
  const [existingAttachment, setExistingAttachment] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [studRes, statsRes, patRes, docRes, instRes] = await Promise.allSettled([
        api.get('/diagnostic-studies'),
        api.get('/diagnostic-studies/stats/summary'),
        api.get('/patients'),
        api.get('/doctors'),
        api.get('/institutions'),
      ]);

      if (studRes.status === 'fulfilled' && studRes.value) {
        setStudies(studRes.value.data || []);
      }
      if (statsRes.status === 'fulfilled' && statsRes.value?.data) {
        setStats(statsRes.value.data);
      }
      if (patRes.status === 'fulfilled' && patRes.value) {
        setPatients(patRes.value.data || []);
      }
      if (docRes.status === 'fulfilled' && docRes.value) {
        setDoctors(docRes.value.data || []);
      }
      if (instRes.status === 'fulfilled' && instRes.value) {
        setInstitutions(instRes.value.data || []);
      }
    } catch (err) {
      showAlert(`Error loading diagnostic studies: ${err.message}`, 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const studyTypes = useMemo(() => {
    return [...new Set(studies.map((s) => s.study_type).filter(Boolean))].sort();
  }, [studies]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return studies.filter((s) => {
      if (patientFilter && String(s.patient_id) !== String(patientFilter)) return false;
      if (studyTypeFilter && s.study_type !== studyTypeFilter) return false;
      if (q) {
        const hay = [
          s.study_type,
          s.body_region,
          s.findings,
          s.conclusion,
          s.patient_first_name,
          s.patient_last_name,
          s.clinical_indication,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [studies, search, patientFilter, studyTypeFilter]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFile(null);
    setExistingAttachment('');
    setModalOpen(true);
  };

  const openEdit = (study) => {
    setEditingId(study.id);
    setForm({
      patient_id: study.patient_id || '',
      study_type: study.study_type || '',
      study_date: study.study_date ? study.study_date.split('T')[0] : '',
      body_region: study.body_region || '',
      ordering_physician_id: study.ordering_physician?.id || '',
      performing_physician_id: study.performing_physician?.id || '',
      institution_id: study.institution?.id || '',
      clinical_indication: study.clinical_indication || '',
      findings: study.findings || '',
      conclusion: study.conclusion || '',
      notes: study.notes || '',
    });
    setFile(null);
    setExistingAttachment(study.attachment_original_name || '');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.patient_id || !form.study_type || !form.study_date) {
      showAlert('Patient, study type, and study date are required', 'warning');
      return;
    }

    const formData = new FormData();
    Object.entries(form).forEach(([key, val]) => {
      if (val !== '' && val !== null && val !== undefined) {
        formData.append(key, val);
      }
    });
    if (file) {
      formData.append('attachment', file);
    }

    setSaving(true);
    try {
      const res = editingId
        ? await api.put(`/diagnostic-studies/${editingId}`, formData)
        : await api.post('/diagnostic-studies', formData);

      if (res.success !== false) {
        showAlert(editingId ? 'Study updated successfully' : 'Study added successfully', 'success');
        setModalOpen(false);
        loadAll();
      } else {
        showAlert(res.error || res.message || 'Error saving study', 'danger');
      }
    } catch (err) {
      showAlert(err.message || 'Error saving study', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this diagnostic study?')) return;
    try {
      await api.delete(`/diagnostic-studies/${id}`);
      showAlert('Study deleted successfully', 'success');
      loadAll();
    } catch (err) {
      showAlert(`Error deleting study: ${err.message}`, 'danger');
    }
  };

  const handleViewAttachment = async (studyId) => {
    try {
      const { blob } = await api.fetchBlob(`/diagnostic-studies/${studyId}/view`);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      showAlert(`Unable to open attachment: ${err.message}`, 'danger');
    }
  };

  return (
    <div className="container mt-4">
      <AlertMessage alert={alert} onDismiss={dismissAlert} />

      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="d-flex align-items-center gap-2">
            <Activity size={28} />
            <span>Diagnostic Studies</span>
          </h1>
          <p className="text-muted mb-0">Imaging, radiology, and clinical diagnostic procedures</p>
        </div>
        {isClinical && (
          <button type="button" className="btn btn-primary d-flex align-items-center gap-1" onClick={openAdd}>
            <Plus size={18} />
            <span>Add Study</span>
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card bg-primary text-white">
            <div className="card-body">
              <div className="small">Total Studies</div>
              <h3 className="mb-0">{stats.total_studies ?? studies.length}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card bg-info text-white">
            <div className="card-body">
              <div className="small">This Month</div>
              <h3 className="mb-0">{stats.this_month ?? 0}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card bg-success text-white">
            <div className="card-body">
              <div className="small">Unique Patients</div>
              <h3 className="mb-0">{stats.unique_patients ?? 0}</h3>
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
                  placeholder="Search study, region, findings..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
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
            <div className="col-md-3">
              <select
                className="form-select"
                value={studyTypeFilter}
                onChange={(e) => setStudyTypeFilter(e.target.value)}
              >
                <option value="">All Study Types</option>
                {studyTypes.map((t) => (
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
                  setPatientFilter('');
                  setStudyTypeFilter('');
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
          <h5 className="mb-0">Studies Registry</h5>
          <span className="badge bg-primary">{filtered.length} studies</span>
        </div>
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-5 text-muted">No diagnostic studies found.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Patient</th>
                    <th>Study Type</th>
                    <th>Body Region</th>
                    <th>Attachment</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <tr key={s.id}>
                      <td>
                        {s.study_date
                          ? new Date(s.study_date).toLocaleDateString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </td>
                      <td>
                        <strong>
                          {s.patient_first_name} {s.patient_last_name}
                        </strong>
                      </td>
                      <td>
                        <span className="badge bg-info text-dark">{s.study_type}</span>
                      </td>
                      <td>{s.body_region || '—'}</td>
                      <td>
                        {s.attachment_original_name ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
                            onClick={() => handleViewAttachment(s.id)}
                          >
                            <Paperclip size={13} />
                            <span>View</span>
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <div className="btn-group btn-group-sm">
                          {isClinical && (
                            <button
                              type="button"
                              className="btn btn-outline-primary"
                              onClick={() => openEdit(s)}
                            >
                              <Pencil size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline-info"
                            onClick={() => {
                              setSelected(s);
                              setViewModalOpen(true);
                            }}
                          >
                            <Eye size={14} />
                          </button>
                          {isClinical && (
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              onClick={() => handleDelete(s.id)}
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
        title={editingId ? 'Edit Diagnostic Study' : 'Add Diagnostic Study'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="studyForm" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Study' : 'Save Study'}
            </button>
          </>
        }
      >
        <form id="studyForm" onSubmit={handleSave}>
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
              <label className="form-label">Study Type *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g., X-Ray, MRI, CT Scan, Ultrasound"
                value={form.study_type}
                onChange={(e) => setForm((f) => ({ ...f, study_type: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Study Date *</label>
              <input
                type="date"
                className="form-control"
                value={form.study_date}
                onChange={(e) => setForm((f) => ({ ...f, study_date: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Body Region</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g., Chest, Brain, Knee"
                value={form.body_region}
                onChange={(e) => setForm((f) => ({ ...f, body_region: e.target.value }))}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label">Ordering Physician</label>
              <select
                className="form-select"
                value={form.ordering_physician_id}
                onChange={(e) => setForm((f) => ({ ...f, ordering_physician_id: e.target.value }))}
              >
                <option value="">Select Doctor</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    Dr. {d.first_name} {d.last_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Performing Physician</label>
              <select
                className="form-select"
                value={form.performing_physician_id}
                onChange={(e) =>
                  setForm((f) => ({ ...f, performing_physician_id: e.target.value }))
                }
              >
                <option value="">Select Doctor</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    Dr. {d.first_name} {d.last_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-4">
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
            <div className="col-12">
              <label className="form-label">Clinical Indication</label>
              <input
                type="text"
                className="form-control"
                value={form.clinical_indication}
                onChange={(e) => setForm((f) => ({ ...f, clinical_indication: e.target.value }))}
              />
            </div>
            <div className="col-12">
              <label className="form-label">Findings</label>
              <textarea
                className="form-control"
                rows={2}
                value={form.findings}
                onChange={(e) => setForm((f) => ({ ...f, findings: e.target.value }))}
              />
            </div>
            <div className="col-12">
              <label className="form-label">Conclusion</label>
              <textarea
                className="form-control"
                rows={2}
                value={form.conclusion}
                onChange={(e) => setForm((f) => ({ ...f, conclusion: e.target.value }))}
              />
            </div>
            <div className="col-12">
              <label className="form-label">Attachment (PDF/Image)</label>
              <input
                type="file"
                className="form-control"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
              {existingAttachment && (
                <small className="text-muted">Current file: {existingAttachment}</small>
              )}
            </div>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        show={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        title="Diagnostic Study Details"
        size="lg"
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
              <strong>Study Type:</strong> {selected.study_type}
            </div>
            <div className="col-6">
              <strong>Body Region:</strong> {selected.body_region || '—'}
            </div>
            <div className="col-6">
              <strong>Study Date:</strong>{' '}
              {selected.study_date ? new Date(selected.study_date).toLocaleDateString() : '—'}
            </div>
            <div className="col-12">
              <strong>Clinical Indication:</strong> {selected.clinical_indication || '—'}
            </div>
            <div className="col-12">
              <strong>Findings:</strong> {selected.findings || '—'}
            </div>
            <div className="col-12">
              <strong>Conclusion:</strong> {selected.conclusion || '—'}
            </div>
            {selected.notes && (
              <div className="col-12">
                <strong>Notes:</strong> {selected.notes}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
