'use strict';
const request = require('supertest');
const createApp = require('../helpers/createApp');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/mongoMemory');
const { Appointment, Patient, Doctor, TestResult } = require('../../src/models');
const appointmentsRouter = require('../../src/routes/appointments');

const adminApp = createApp(appointmentsRouter, { role: 'admin' });
const noPatientApp = createApp(appointmentsRouter, { role: 'patient', patientId: null });

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('Appointments Routes (MongoDB / Mongoose)', () => {
  it('GET /dashboard/upcoming returns upcoming scheduled appointments', async () => {
    const p = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const d = await Doctor.create({ first_name: 'Gregory', last_name: 'House' });
    await Appointment.create({
      patient_id: p._id,
      doctor_id: d._id,
      appointment_date: new Date(Date.now() + 86400000),
      status: 'scheduled',
      type: 'Checkup'
    });

    const res = await request(adminApp).get('/dashboard/upcoming');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].patient_first_name).toBe('Alice');
  });

  it('GET /stats/summary returns appointment stats', async () => {
    const p = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    await Appointment.create({
      patient_id: p._id,
      appointment_date: new Date(Date.now() + 86400000),
      status: 'scheduled'
    });

    const res = await request(adminApp).get('/stats/summary');
    expect(res.status).toBe(200);
    expect(res.body.data.total_appointments).toBe(1);
    expect(res.body.data.upcoming).toBe(1);
  });

  it('GET / returns empty array for user without patientId', async () => {
    const res = await request(noPatientApp).get('/');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('POST / creates appointment and rejects past scheduled dates', async () => {
    const p = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });

    const pastRes = await request(adminApp).post('/').send({
      patient_id: String(p._id),
      appointment_date: new Date(Date.now() - 86400000).toISOString(),
      status: 'scheduled'
    });
    expect(pastRes.status).toBe(400);

    const futureRes = await request(adminApp).post('/').send({
      patient_id: String(p._id),
      appointment_date: new Date(Date.now() + 86400000).toISOString(),
      status: 'scheduled',
      type: 'Consultation'
    });
    expect(futureRes.status).toBe(201);
    expect(futureRes.body.data.type).toBe('Consultation');
  });

  it('PUT /:id updates appointment', async () => {
    const p = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const appt = await Appointment.create({
      patient_id: p._id,
      appointment_date: new Date(Date.now() + 86400000),
      status: 'scheduled'
    });

    const res = await request(adminApp).put(`/${appt._id}`).send({
      patient_id: String(p._id),
      appointment_date: appt.appointment_date,
      status: 'completed',
      diagnosis: 'Healthy'
    });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('completed');
  });

  it('DELETE /:id returns 409 when linked test results exist, otherwise deletes', async () => {
    const p = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const appt = await Appointment.create({
      patient_id: p._id,
      appointment_date: new Date(Date.now() + 86400000)
    });
    const tr = await TestResult.create({
      patient_id: p._id,
      appointment_id: appt._id,
      test_name: 'CBC',
      test_type: 'Blood',
      test_date: new Date()
    });

    const blockedRes = await request(adminApp).delete(`/${appt._id}`);
    expect(blockedRes.status).toBe(409);

    await TestResult.findByIdAndDelete(tr._id);
    const okRes = await request(adminApp).delete(`/${appt._id}`);
    expect(okRes.status).toBe(200);
  });
});
