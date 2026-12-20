'use strict';
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/mongoMemory');
const { User, Patient, Appointment, Medication, Prescription } = require('../../src/models');
const {
  authenticateToken,
  requireRole,
  requireAdmin,
  requireDoctorOrAdmin,
  authorizePatientAccess,
  authorizePrescriptionAccess,
  addPatientFilter
} = require('../../src/middleware/auth');

const JWT_SECRET = process.env.JWT_SECRET;

function mockHttp(headers = {}, extra = {}) {
  const req = {
    headers,
    user: undefined,
    params: {},
    body: {},
    originalUrl: '/api/test',
    socket: { remoteAddress: '127.0.0.1' },
    ...extra
  };
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis()
  };
  const next = jest.fn();
  return { req, res, next };
}

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('authenticateToken', () => {
  it('returns 401 when Authorization header is absent', async () => {
    const { req, res, next } = mockHttp();
    await authenticateToken(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ success: false, error: 'Access token required' });
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 401 when Bearer token is missing from header', async () => {
    const { req, res, next } = mockHttp({ authorization: 'Bearer ' });
    await authenticateToken(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 403 for a completely invalid token string', async () => {
    const { req, res, next } = mockHttp({ authorization: 'Bearer not.a.real.token' });
    await authenticateToken(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ success: false, error: 'Invalid or expired token' });
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 403 for an expired token', async () => {
    const expired = jwt.sign({ userId: new mongoose.Types.ObjectId(), username: 'test', role: 'user' }, JWT_SECRET, { expiresIn: '-1s' });
    const { req, res, next } = mockHttp({ authorization: `Bearer ${expired}` });
    await authenticateToken(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 403 when token is signed with wrong secret', async () => {
    const wrong = jwt.sign({ userId: new mongoose.Types.ObjectId(), username: 'test', role: 'user' }, 'wrong-secret');
    const { req, res, next } = mockHttp({ authorization: `Bearer ${wrong}` });
    await authenticateToken(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it('returns 401 when user does not exist in DB', async () => {
    const ghostId = new mongoose.Types.ObjectId();
    const token = jwt.sign({ userId: String(ghostId), username: 'ghost', role: 'user' }, JWT_SECRET);
    const { req, res, next } = mockHttp({ authorization: `Bearer ${token}` });
    await authenticateToken(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ success: false, error: 'Invalid or inactive user' });
  });

  it('returns 401 when user exists but is_active is false', async () => {
    const user = await User.create({
      username: 'inactive',
      email: 'inactive@example.com',
      password_hash: 'hash',
      role: 'user',
      is_active: false
    });
    const token = jwt.sign({ userId: String(user._id), username: 'inactive', role: 'user' }, JWT_SECRET);
    const { req, res, next } = mockHttp({ authorization: `Bearer ${token}` });
    await authenticateToken(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('populates req.user and calls next() for a valid active user', async () => {
    const patient = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const user = await User.create({
      username: 'admin',
      email: 'admin@example.com',
      password_hash: 'hash',
      role: 'admin',
      is_active: true,
      patient_id: patient._id
    });
    const token = jwt.sign({ userId: String(user._id), username: 'admin', role: 'admin' }, JWT_SECRET);
    const { req, res, next } = mockHttp({ authorization: `Bearer ${token}` });
    await authenticateToken(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.user).toEqual({
      id: String(user._id),
      userId: String(user._id),
      username: 'admin',
      role: 'admin',
      patientId: String(patient._id)
    });
  });

  it('sets patientId to null when DB user has null patient_id', async () => {
    const user = await User.create({
      username: 'user3',
      email: 'user3@example.com',
      password_hash: 'hash',
      role: 'user',
      is_active: true,
      patient_id: null
    });
    const token = jwt.sign({ userId: String(user._id), username: 'user3', role: 'user' }, JWT_SECRET);
    const { req, res, next } = mockHttp({ authorization: `Bearer ${token}` });
    await authenticateToken(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.user.patientId).toBeNull();
  });
});

describe('requireRole & RBAC', () => {
  it('returns 401 when req.user is missing', () => {
    const { req, res, next } = mockHttp();
    requireAdmin(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('returns 403 when role is not allowed', () => {
    const { req, res, next } = mockHttp({}, { user: { id: '1', role: 'patient' } });
    requireDoctorOrAdmin(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it('calls next when role is allowed', () => {
    const { req, res, next } = mockHttp({}, { user: { id: '1', role: 'doctor' } });
    requireRole(['doctor', 'admin'])(req, res, next);
    expect(next).toHaveBeenCalled();
  });
});

describe('authorizePrescriptionAccess', () => {
  it('blocks patient from viewing another patient prescription', async () => {
    const p1 = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const p2 = await Patient.create({ first_name: 'Bob', last_name: 'Jones' });
    const med = await Medication.create({ name: 'Metformin' });
    const appt = await Appointment.create({ patient_id: p2._id, appointment_date: new Date(Date.now() + 86400000) });
    const rx = await Prescription.create({
      appointment_id: appt._id,
      medication_id: med._id,
      dosage: '500mg',
      frequency: 'BID',
      duration: '30d'
    });

    const { req, res, next } = mockHttp({}, {
      params: { id: String(rx._id) },
      user: { id: 'u1', role: 'patient', patientId: String(p1._id) }
    });
    await authorizePrescriptionAccess(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows patient to view their own prescription', async () => {
    const p1 = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const med = await Medication.create({ name: 'Metformin' });
    const appt = await Appointment.create({ patient_id: p1._id, appointment_date: new Date(Date.now() + 86400000) });
    const rx = await Prescription.create({
      appointment_id: appt._id,
      medication_id: med._id,
      dosage: '500mg',
      frequency: 'BID',
      duration: '30d'
    });

    const { req, res, next } = mockHttp({}, {
      params: { id: String(rx._id) },
      user: { id: 'u1', role: 'patient', patientId: String(p1._id) }
    });
    await authorizePrescriptionAccess(req, res, next);
    expect(next).toHaveBeenCalled();
  });
});

describe('addPatientFilter & authorizePatientAccess', () => {
  it('sets patientFilter to null for admin/doctor', () => {
    const { req, res, next } = mockHttp({}, { user: { role: 'admin', patientId: null } });
    addPatientFilter(req, res, next);
    expect(req.patientFilter).toBeNull();
  });

  it('sets patientFilter to none for user without patientId', () => {
    const { req, res, next } = mockHttp({}, { user: { role: 'patient', patientId: null } });
    addPatientFilter(req, res, next);
    expect(req.patientFilter).toBe('none');
  });

  it('authorizePatientAccess blocks cross-tenant access', async () => {
    const { req, res, next } = mockHttp({}, {
      params: { id: 'other-id' },
      user: { id: 'u1', role: 'patient', patientId: 'own-id' }
    });
    await authorizePatientAccess(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
  });
});
