import React, { useEffect, useState } from 'react';
import { Users as UsersIcon, Plus, Pencil, Key, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import Modal from '../components/Modal';
import AlertMessage from '../components/AlertMessage';
import { useAlert } from '../hooks/useAlert';

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  username: '',
  email: '',
  role: 'patient',
  patientId: '',
  isActive: true,
  password: '',
};

export default function Users() {
  const { alert, showAlert, dismissAlert } = useAlert();

  const [users, setUsers] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState({ id: '', name: '' });
  const [newPassword, setNewPassword] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [uRes, pRes] = await Promise.allSettled([api.get('/users'), api.get('/patients')]);
      if (uRes.status === 'fulfilled' && uRes.value.success) {
        setUsers(uRes.value.data || []);
      }
      if (pRes.status === 'fulfilled' && pRes.value.success) {
        setPatients(pRes.value.data || []);
      }
    } catch (err) {
      showAlert(`Error loading users: ${err.message}`, 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditingId(u.id);
    setForm({
      firstName: u.first_name || u.firstName || '',
      lastName: u.last_name || u.lastName || '',
      username: u.username || '',
      email: u.email || '',
      role: u.role || 'patient',
      patientId: u.patient_id || u.patientId || '',
      isActive: u.is_active !== undefined ? Boolean(u.is_active) : true,
      password: '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim() || !form.username.trim() || !form.email.trim()) {
      showAlert('Please fill in all required fields', 'warning');
      return;
    }

    if (!editingId && (!form.password || form.password.length < 6)) {
      showAlert('Password must be at least 6 characters long', 'warning');
      return;
    }

    const payload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      username: form.username.trim(),
      email: form.email.trim(),
      role: form.role,
      patientId: form.patientId || null,
      isActive: form.isActive,
      ...(editingId ? {} : { password: form.password }),
    };

    setSaving(true);
    try {
      const res = editingId
        ? await api.put(`/users/${editingId}`, payload)
        : await api.post('/users', payload);

      if (res.success) {
        showAlert(res.message || 'User saved successfully', 'success');
        setModalOpen(false);
        loadAll();
      } else {
        showAlert(res.error || 'Failed to save user', 'danger');
      }
    } catch (err) {
      showAlert(`Error saving user: ${err.message}`, 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (u) => {
    if (u.role === 'admin' && users.filter((x) => x.role === 'admin').length <= 1) {
      showAlert('Cannot delete the last admin user', 'warning');
      return;
    }
    const name = `${u.first_name || u.firstName} ${u.last_name || u.lastName}`;
    if (!window.confirm(`Are you sure you want to delete user "${name}"?`)) return;

    try {
      const res = await api.delete(`/users/${u.id}`);
      if (res.success) {
        showAlert(res.message || 'User deleted', 'success');
        loadAll();
      } else {
        showAlert(res.error || 'Failed to delete user', 'danger');
      }
    } catch (err) {
      showAlert(`Error deleting user: ${err.message}`, 'danger');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      showAlert('Password must be at least 6 characters long', 'warning');
      return;
    }

    try {
      const res = await api.put(`/users/${resetTarget.id}/reset-password`, { newPassword });
      if (res.success) {
        showAlert(res.message || 'Password reset successfully', 'success');
        setResetOpen(false);
        setNewPassword('');
      } else {
        showAlert(res.error || 'Failed to reset password', 'danger');
      }
    } catch (err) {
      showAlert(`Error resetting password: ${err.message}`, 'danger');
    }
  };

  return (
    <div className="container mt-4">
      <AlertMessage alert={alert} onDismiss={dismissAlert} />

      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="d-flex align-items-center gap-2">
            <UsersIcon size={28} />
            <span>User Management</span>
          </h1>
          <p className="text-muted mb-0">Manage system accounts, roles, and patient record links</p>
        </div>
        <button type="button" className="btn btn-primary d-flex align-items-center gap-1" onClick={openAdd}>
          <Plus size={18} />
          <span>Add User</span>
        </button>
      </div>

      <div className="card">
        <div className="card-header d-flex justify-content-between align-items-center">
          <h5 className="mb-0">System Users</h5>
          <span className="badge bg-primary">{users.length} users</span>
        </div>
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status" />
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-5 text-muted">No users found.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Patient Access</th>
                    <th>Status</th>
                    <th>Last Login</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const first = u.first_name || u.firstName || '';
                    const last = u.last_name || u.lastName || '';
                    return (
                      <tr key={u.id}>
                        <td>
                          <strong>
                            {first} {last}
                          </strong>
                        </td>
                        <td>{u.username}</td>
                        <td>{u.email}</td>
                        <td>
                          <span
                            className={`badge ${
                              u.role === 'admin'
                                ? 'bg-primary'
                                : u.role === 'doctor'
                                ? 'bg-success'
                                : 'bg-info text-dark'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td>
                          {u.patient_id ? (
                            `${u.patient_first_name || ''} ${u.patient_last_name || ''}`.trim() ||
                            u.patient_id
                          ) : (
                            <span className="text-muted">None</span>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${u.is_active ? 'bg-success' : 'bg-danger'}`}>
                            {u.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td>
                          {u.last_login ? new Date(u.last_login).toLocaleDateString() : 'Never'}
                        </td>
                        <td>
                          <div className="btn-group btn-group-sm">
                            <button
                              type="button"
                              className="btn btn-outline-primary"
                              title="Edit"
                              onClick={() => openEdit(u)}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-warning"
                              title="Reset Password"
                              onClick={() => {
                                setResetTarget({ id: u.id, name: `${first} ${last}` });
                                setNewPassword('');
                                setResetOpen(true);
                              }}
                            >
                              <Key size={14} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              title="Delete"
                              onClick={() => handleDelete(u)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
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

      {/* Add/Edit User Modal */}
      <Modal
        show={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit User' : 'Add User'}
        size="lg"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="userForm" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update User' : 'Save User'}
            </button>
          </>
        }
      >
        <form id="userForm" onSubmit={handleSave}>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label">First Name *</label>
              <input
                type="text"
                className="form-control"
                value={form.firstName}
                onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Last Name *</label>
              <input
                type="text"
                className="form-control"
                value={form.lastName}
                onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Username *</label>
              <input
                type="text"
                className="form-control"
                value={form.username}
                onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-6">
              <label className="form-label">Email *</label>
              <input
                type="email"
                className="form-control"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                required
              />
            </div>
            <div className="col-md-4">
              <label className="form-label">Role</label>
              <select
                className="form-select"
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              >
                <option value="patient">Patient</option>
                <option value="doctor">Doctor</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Linked Patient</label>
              <select
                className="form-select"
                value={form.patientId}
                onChange={(e) => setForm((f) => ({ ...f, patientId: e.target.value }))}
              >
                <option value="">No specific patient</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.first_name} {p.last_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Status</label>
              <select
                className="form-select"
                value={String(form.isActive)}
                onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.value === 'true' }))}
              >
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>
            {!editingId && (
              <div className="col-12">
                <label className="form-label">Password *</label>
                <input
                  type="password"
                  className="form-control"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  required
                />
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        show={resetOpen}
        onClose={() => setResetOpen(false)}
        title={`Reset Password — ${resetTarget.name}`}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setResetOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="resetPwdForm" className="btn btn-warning">
              Reset Password
            </button>
          </>
        }
      >
        <form id="resetPwdForm" onSubmit={handleResetPassword}>
          <label className="form-label">New Password (min 6 chars) *</label>
          <input
            type="password"
            className="form-control"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
        </form>
      </Modal>
    </div>
  );
}
