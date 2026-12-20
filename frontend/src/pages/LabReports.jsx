import React, { useEffect, useState, useMemo } from 'react';
import {
  FileText,
  Upload,
  Plus,
  Search,
  Pencil,
  Eye,
  Trash2,
  Download,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import AlertMessage from '../components/AlertMessage';
import { useAlert } from '../hooks/useAlert';

const EMPTY_VALUE_ROW = () => ({
  parameter_name: '',
  value: '',
  unit: '',
  reference_range: '',
  status: 'Normal',
});

const EMPTY_MANUAL = {
  patient_id: '',
  appointment_id: '',
  test_name: '',
  test_type: 'Blood',
  test_date: '',
  institution_id: '',
  performed_by_id: '',
};

export default function LabReports() {
  const { isClinical } = useAuth();
  const { alert, showAlert, dismissAlert } = useAlert();

  const [reports, setReports] = useState([]);
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [stats, setStats] = useState({
    total_reports: 0,
    abnormal_count: 0,
    pdf_count: 0,
  });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [patientFilter, setPatientFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  // Manual / Edit modal
  const [manualOpen, setManualOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [manualForm, setManualForm] = useState(EMPTY_MANUAL);
  const [labValues, setLabValues] = useState([EMPTY_VALUE_ROW()]);
  const [saving, setSaving] = useState(false);

  // Upload PDF modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    patient_id: '',
    test_name: '',
    test_type: 'Blood',
    test_date: '',
    institution_id: '',
  });
  const [pdfFile, setPdfFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  // View modal
  const [viewOpen, setViewOpen] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [repRes, statsRes, patRes, apptRes, instRes, docRes] = await Promise.allSettled([
        api.get('/test-results'),
        api.get('/test-results/stats/summary'),
        api.get('/patients'),
        api.get('/appointments'),
        api.get('/institutions'),
        api.get('/doctors'),
      ]);

      if (repRes.status === 'fulfilled' && repRes.value.success) {
        setReports(repRes.value.data || []);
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
      if (instRes.status === 'fulfilled' && instRes.value.success) {
        setInstitutions(instRes.value.data || []);
      }
      if (docRes.status === 'fulfilled' && docRes.value.success) {
        setDoctors(docRes.value.data || []);
      }
    } catch (err) {
      showAlert(`Error loading lab reports: ${err.message}`, 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (patientFilter && String(r.patient_id) !== String(patientFilter)) return false;
      if (typeFilter && r.test_type !== typeFilter) return false;
      if (q) {
        const hay = `${r.test_name || ''} ${r.test_type || ''} ${r.patient_first_name || ''} ${
          r.patient_last_name || ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, search, patientFilter, typeFilter]);

  const openAddManual = () => {
    setEditingId(null);
    setManualForm(EMPTY_MANUAL);
    setLabValues([EMPTY_VALUE_ROW()]);
    setManualOpen(true);
  };

  const openEditManual = async (id) => {
    try {
      const res = await api.get(`/test-results/${id}`);
      if (res.success && res.data) {
        const r = res.data;
        setEditingId(id);
        setManualForm({
          patient_id: r.patient_id || '',
          appointment_id: r.appointment_id || '',
          test_name: r.test_name || '',
          test_type: r.test_type || 'Blood',
          test_date: r.test_date ? r.test_date.split('T')[0] : '',
          institution_id: r.institution_id || '',
          performed_by_id: r.performed_by_id || '',
        });
        setLabValues(
          r.lab_values && r.lab_values.length > 0
            ? r.lab_values.map((v) => ({
                parameter_name: v.parameter_name || '',
                value: String(v.value ?? ''),
                unit: v.unit || '',
                reference_range: v.reference_range || '',
                status: v.status || 'Normal',
              }))
            : [EMPTY_VALUE_ROW()]
        );
        setManualOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading report: ${err.message}`, 'danger');
    }
  };

  const openView = async (id) => {
    try {
      const res = await api.get(`/test-results/${id}`);
      if (res.success && res.data) {
        setSelectedReport(res.data);
        setViewOpen(true);
      }
    } catch (err) {
      showAlert(`Error loading report details: ${err.message}`, 'danger');
    }
  };

  const handleSaveManual = async (e) => {
    e.preventDefault();
    const cleanedValues = labValues
      .filter((v) => v.parameter_name.trim() && v.value !== '' && !Number.isNaN(Number(v.value)))
      .map((v) => ({
        parameter_name: v.parameter_name.trim(),
        value: Number(v.value),
        unit: v.unit.trim() || null,
        reference_range: v.reference_range.trim() || null,
        status: v.status || 'Normal',
      }));

    if (cleanedValues.length === 0) {
      showAlert('Please add at least one valid lab value', 'warning');
      return;
    }

    const payload = {
      patient_id: manualForm.patient_id,
      appointment_id: manualForm.appointment_id || null,
      test_name: manualForm.test_name.trim(),
      test_type: manualForm.test_type || 'Blood',
      test_date: manualForm.test_date,
      institution_id: manualForm.institution_id || null,
      performed_by_id: manualForm.performed_by_id || null,
      lab_values: cleanedValues,
    };

    setSaving(true);
    try {
      const res = editingId
        ? await api.put(`/test-results/${editingId}`, payload)
        : await api.post('/test-results', payload);

      if (res.success) {
        showAlert(res.message || 'Lab report saved successfully', 'success');
        setManualOpen(false);
        loadAll();
      } else {
        showAlert(res.error || 'Failed to save lab report', 'danger');
      }
    } catch (err) {
      showAlert(`Error saving lab report: ${err.message}`, 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPdf = async (e) => {
    e.preventDefault();
    if (!pdfFile) {
      showAlert('Please select a PDF file', 'warning');
      return;
    }
    if (pdfFile.type !== 'application/pdf') {
      showAlert('Only PDF files are allowed', 'danger');
      return;
    }

    const formData = new FormData();
    formData.append('pdf', pdfFile);
    formData.append('patient_id', uploadForm.patient_id);
    formData.append('test_name', uploadForm.test_name);
    formData.append('test_type', uploadForm.test_type || 'Blood');
    formData.append('test_date', uploadForm.test_date);
    if (uploadForm.institution_id) formData.append('institution_id', uploadForm.institution_id);

    setUploading(true);
    try {
      const res = await api.post('/test-results/upload', formData);
      if (res.success) {
        showAlert('PDF uploaded successfully', 'success');
        setUploadOpen(false);
        setPdfFile(null);
        loadAll();
      } else {
        showAlert(res.error || 'Failed to upload PDF', 'danger');
      }
    } catch (err) {
      showAlert(`Error uploading PDF: ${err.message}`, 'danger');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this lab report?')) return;
    try {
      const res = await api.delete(`/test-results/${id}`);
      if (res.success) {
        showAlert(res.message || 'Lab report deleted', 'success');
        loadAll();
      } else {
        showAlert(res.error || 'Failed to delete lab report', 'danger');
      }
    } catch (err) {
      showAlert(`Error deleting lab report: ${err.message}`, 'danger');
    }
  };

  const handleViewPdf = async (reportId) => {
    try {
      const { blob } = await api.fetchBlob(`/test-results/${reportId}/view`);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      showAlert(`Error viewing PDF: ${err.message}`, 'danger');
    }
  };

  const handleDownloadPdf = async (reportId) => {
    try {
      const { blob, contentDisposition } = await api.fetchBlob(`/test-results/${reportId}/download`);
      let filename = 'lab-report.pdf';
      const match = /filename="?([^"]+)"?/i.exec(contentDisposition);
      if (match?.[1]) filename = match[1];
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showAlert(`Error downloading PDF: ${err.message}`, 'danger');
    }
  };

  return (
    <div className="container mt-4">
      <AlertMessage alert={alert} onDismiss={dismissAlert} />

      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="d-flex align-items-center gap-2">
            <FileText size={28} />
            <span>Lab Reports</span>
          </h1>
          <p className="text-muted mb-0">Laboratory test results, biomarkers, and PDF reports</p>
        </div>
        {isClinical && (
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-outline-primary d-flex align-items-center gap-1"
              onClick={() => setUploadOpen(true)}
            >
              <Upload size={16} />
              <span>Upload PDF</span>
            </button>
            <button
              type="button"
              className="btn btn-primary d-flex align-items-center gap-1"
              onClick={openAddManual}
            >
              <Plus size={16} />
              <span>Manual Entry</span>
            </button>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card bg-primary text-white">
            <div className="card-body">
              <div className="small">Total Lab Reports</div>
              <h3 className="mb-0">{stats.total_reports ?? reports.length}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card bg-warning text-white">
            <div className="card-body">
              <div className="small">Abnormal Values</div>
              <h3 className="mb-0">{stats.abnormal_count ?? 0}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card bg-info text-white">
            <div className="card-body">
              <div className="small">PDF Reports</div>
              <h3 className="mb-0">{stats.pdf_count ?? 0}</h3>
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
                  placeholder="Search test name or patient..."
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
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="">All Test Types</option>
                <option value="Blood">Blood</option>
                <option value="Urine">Urine</option>
                <option value="Microbiology">Microbiology</option>
                <option value="Pathology">Pathology</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="col-md-2">
              <button
                type="button"
                className="btn btn-outline-secondary w-100 d-flex align-items-center justify-content-center gap-1"
                onClick={() => {
                  setSearch('');
                  setPatientFilter('');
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
          <h5 className="mb-0">Test Results</h5>
          <span className="badge bg-primary">{filtered.length} reports</span>
        </div>
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-5 text-muted">No lab reports found.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Patient</th>
                    <th>Test Name</th>
                    <th>Type</th>
                    <th>PDF</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id}>
                      <td>{r.test_date ? new Date(r.test_date).toLocaleDateString() : '—'}</td>
                      <td>
                        <strong>
                          {r.patient_first_name} {r.patient_last_name}
                        </strong>
                      </td>
                      <td>{r.test_name}</td>
                      <td>
                        <span className="badge bg-secondary">{r.test_type || 'Blood'}</span>
                      </td>
                      <td>
                        {r.pdf_path || r.file_path ? (
                          <div className="btn-group btn-group-sm">
                            <button
                              type="button"
                              className="btn btn-outline-secondary"
                              title="View PDF"
                              onClick={() => handleViewPdf(r.id)}
                            >
                              <ExternalLink size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary"
                              title="Download PDF"
                              onClick={() => handleDownloadPdf(r.id)}
                            >
                              <Download size={13} />
                            </button>
                          </div>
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
                              onClick={() => openEditManual(r.id)}
                            >
                              <Pencil size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline-info"
                            onClick={() => openView(r.id)}
                          >
                            <Eye size={14} />
                          </button>
                          {isClinical && (
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              onClick={() => handleDelete(r.id)}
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

      {/* Manual Entry / Edit Modal */}
      <Modal
        show={manualOpen}
        onClose={() => setManualOpen(false)}
        title={editingId ? 'Edit Lab Report' : 'Manual Lab Report Entry'}
        size="xl"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setManualOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="manualReportForm" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update Lab Report' : 'Save Lab Report'}
            </button>
          </>
        }
      >
        <form id="manualReportForm" onSubmit={handleSaveManual}>
          <div className="row g-3 mb-3">
            <div className="col-md-4">
              <label className="form-label">Patient *</label>
              <select
                className="form-select"
                value={manualForm.patient_id}
                onChange={(e) => setManualForm((f) => ({ ...f, patient_id: e.target.value }))}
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
            <div className="col-md-4">
              <label className="form-label">Test Name *</label>
              <input
                type="text"
                className="form-control"
                value={manualForm.test_name}
                onChange={(e) => setManualForm((f) => ({ ...f, test_name: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-4">
              <label className="form-label">Test Date *</label>
              <input
                type="date"
                className="form-control"
                value={manualForm.test_date}
                onChange={(e) => setManualForm((f) => ({ ...f, test_date: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-4">
              <label className="form-label">Test Type</label>
              <select
                className="form-select"
                value={manualForm.test_type}
                onChange={(e) => setManualForm((f) => ({ ...f, test_type: e.target.value }))}
              >
                <option value="Blood">Blood</option>
                <option value="Urine">Urine</option>
                <option value="Microbiology">Microbiology</option>
                <option value="Pathology">Pathology</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Appointment</label>
              <select
                className="form-select"
                value={manualForm.appointment_id}
                onChange={(e) => setManualForm((f) => ({ ...f, appointment_id: e.target.value }))}
              >
                <option value="">None</option>
                {appointments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.patient_first_name} {a.patient_last_name} —{' '}
                    {new Date(a.appointment_date).toLocaleDateString()}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Performing Doctor</label>
              <select
                className="form-select"
                value={manualForm.performed_by_id}
                onChange={(e) => setManualForm((f) => ({ ...f, performed_by_id: e.target.value }))}
              >
                <option value="">None</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    Dr. {d.first_name} {d.last_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="d-flex justify-content-between align-items-center mb-2">
            <h6 className="mb-0">Lab Values</h6>
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={() => setLabValues((prev) => [...prev, EMPTY_VALUE_ROW()])}
            >
              + Add Parameter
            </button>
          </div>

          {labValues.map((row, idx) => (
            <div key={idx} className="row g-2 mb-2 align-items-center">
              <div className="col-md-3">
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Parameter (e.g., WBC)"
                  value={row.parameter_name}
                  onChange={(e) =>
                    setLabValues((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, parameter_name: e.target.value } : r))
                    )
                  }
                />
              </div>
              <div className="col-md-2">
                <input
                  type="number"
                  step="any"
                  className="form-control form-control-sm"
                  placeholder="Value"
                  value={row.value}
                  onChange={(e) =>
                    setLabValues((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                    )
                  }
                />
              </div>
              <div className="col-md-2">
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Unit"
                  value={row.unit}
                  onChange={(e) =>
                    setLabValues((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, unit: e.target.value } : r))
                    )
                  }
                />
              </div>
              <div className="col-md-2">
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Ref Range"
                  value={row.reference_range}
                  onChange={(e) =>
                    setLabValues((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, reference_range: e.target.value } : r))
                    )
                  }
                />
              </div>
              <div className="col-md-2">
                <select
                  className="form-select form-select-sm"
                  value={row.status}
                  onChange={(e) =>
                    setLabValues((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, status: e.target.value } : r))
                    )
                  }
                >
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                  <option value="Low">Low</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
              <div className="col-md-1">
                {labValues.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger w-100"
                    onClick={() => setLabValues((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
          ))}
        </form>
      </Modal>

      {/* Upload PDF Modal */}
      <Modal
        show={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Lab Report PDF"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setUploadOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="uploadPdfForm" className="btn btn-primary" disabled={uploading}>
              {uploading ? 'Uploading...' : 'Upload PDF'}
            </button>
          </>
        }
      >
        <form id="uploadPdfForm" onSubmit={handleUploadPdf}>
          <div className="mb-3">
            <label className="form-label">Patient *</label>
            <select
              className="form-select"
              value={uploadForm.patient_id}
              onChange={(e) => setUploadForm((f) => ({ ...f, patient_id: e.target.value }))}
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
          <div className="mb-3">
            <label className="form-label">Test Name *</label>
            <input
              type="text"
              className="form-control"
              value={uploadForm.test_name}
              onChange={(e) => setUploadForm((f) => ({ ...f, test_name: e.target.value }))}
              required
            />
          </div>
          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <label className="form-label">Test Type</label>
              <select
                className="form-select"
                value={uploadForm.test_type}
                onChange={(e) => setUploadForm((f) => ({ ...f, test_type: e.target.value }))}
              >
                <option value="Blood">Blood</option>
                <option value="Urine">Urine</option>
                <option value="Microbiology">Microbiology</option>
                <option value="Pathology">Pathology</option>
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label">Test Date *</label>
              <input
                type="date"
                className="form-control"
                value={uploadForm.test_date}
                onChange={(e) => setUploadForm((f) => ({ ...f, test_date: e.target.value }))}
                required
              />
            </div>
          </div>
          <div className="mb-3">
            <label className="form-label">Institution</label>
            <select
              className="form-select"
              value={uploadForm.institution_id}
              onChange={(e) => setUploadForm((f) => ({ ...f, institution_id: e.target.value }))}
            >
              <option value="">None</option>
              {institutions.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
          </div>
          <div className="mb-3">
            <label className="form-label">PDF File (max 10MB) *</label>
            <input
              type="file"
              accept="application/pdf"
              className="form-control"
              onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
              required
            />
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        show={viewOpen}
        onClose={() => setViewOpen(false)}
        title="Lab Report Details"
        size="lg"
        footer={
          <button type="button" className="btn btn-secondary" onClick={() => setViewOpen(false)}>
            Close
          </button>
        }
      >
        {selectedReport && (
          <div>
            <div className="row g-2 mb-3">
              <div className="col-6">
                <strong>Patient:</strong> {selectedReport.patient_first_name}{' '}
                {selectedReport.patient_last_name}
              </div>
              <div className="col-6">
                <strong>Test Name:</strong> {selectedReport.test_name}
              </div>
              <div className="col-6">
                <strong>Type:</strong> {selectedReport.test_type}
              </div>
              <div className="col-6">
                <strong>Date:</strong>{' '}
                {selectedReport.test_date
                  ? new Date(selectedReport.test_date).toLocaleDateString()
                  : '—'}
              </div>
            </div>
            {selectedReport.lab_values?.length > 0 && (
              <div className="table-responsive">
                <table className="table table-sm table-bordered mb-0">
                  <thead>
                    <tr>
                      <th>Parameter</th>
                      <th>Value</th>
                      <th>Unit</th>
                      <th>Reference Range</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedReport.lab_values.map((v, idx) => (
                      <tr key={idx}>
                        <td>{v.parameter_name}</td>
                        <td>{v.value}</td>
                        <td>{v.unit || '—'}</td>
                        <td>{v.reference_range || '—'}</td>
                        <td>
                          <span
                            className={`badge ${
                              v.status === 'Normal' ? 'bg-success' : 'bg-danger'
                            }`}
                          >
                            {v.status || 'Normal'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
