'use strict';
const request = require('supertest');
const createApp = require('../helpers/createApp');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/mongoMemory');
const { Patient, Doctor, Appointment, Medication, Prescription, PatientMedication } = require('../../src/models');
const prescriptionsRouter = require('../../src/routes/prescriptions');

const adminApp = createApp(prescriptionsRouter, { role: 'admin' });

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('Prescriptions Routes (MongoDB / Mongoose)', () => {
  it('POST / creates prescription and upserts PatientMedication', async () => {
    const pat = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const doc = await Doctor.create({ first_name: 'Gregory', last_name: 'House' });
    const appt = await Appointment.create({ patient_id: pat._id, doctor_id: doc._id, appointment_date: new Date() });
    const med = await Medication.create({ name: 'Metformin', generic_name: 'Metformin HCl' });

    const res = await request(adminApp).post('/').send({
      appointment_id: String(appt._id),
      medication_id: String(med._id),
      dosage: '500mg',
      frequency: 'BID',
      duration: '90 days',
      instructions: 'Take with meals'
    });

    expect(res.status).toBe(201);
    const pm = await PatientMedication.findOne({ patient_id: pat._id, medication_id: med._id });
    expect(pm).not.toBeNull();
    expect(pm.status).toBe('active');
  });

  it('GET / and GET /:id return hydrated prescription with integrity_hash', async () => {
    const pat = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const appt = await Appointment.create({ patient_id: pat._id, appointment_date: new Date() });
    const med = await Medication.create({ name: 'Lisinopril' });
    const rx = await Prescription.create({
      appointment_id: appt._id,
      medication_id: med._id,
      dosage: '10mg',
      frequency: 'QD',
      duration: '30 days'
    });

    const listRes = await request(adminApp).get('/');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].medication_name).toBe('Lisinopril');

    const oneRes = await request(adminApp).get(`/${rx._id}`);
    expect(oneRes.status).toBe(200);
    expect(oneRes.body.data.integrity_hash).toBeDefined();
  });

  it('GET /patient/:patient_id enforces RBAC', async () => {
    const p1 = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const p2 = await Patient.create({ first_name: 'Bob', last_name: 'Jones' });
    const patientApp = createApp(prescriptionsRouter, { role: 'patient', patientId: String(p1._id) });

    const blocked = await request(patientApp).get(`/patient/${p2._id}`);
    expect(blocked.status).toBe(403);

    const ok = await request(patientApp).get(`/patient/${p1._id}`);
    expect(ok.status).toBe(200);
  });

  it('GET /stats/summary returns prescription summary', async () => {
    const pat = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const appt = await Appointment.create({ patient_id: pat._id, appointment_date: new Date() });
    const med = await Medication.create({ name: 'Lisinopril' });
    await Prescription.create({
      appointment_id: appt._id,
      medication_id: med._id,
      dosage: '10mg',
      frequency: 'QD',
      duration: '30 days'
    });

    const res = await request(adminApp).get('/stats/summary');
    expect(res.status).toBe(200);
    expect(res.body.data.total_prescriptions).toBe(1);
  });

  it('PUT /:id updates prescription and DELETE /:id removes it', async () => {
    const pat = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const appt = await Appointment.create({ patient_id: pat._id, appointment_date: new Date() });
    const med = await Medication.create({ name: 'Lisinopril' });
    const rx = await Prescription.create({
      appointment_id: appt._id,
      medication_id: med._id,
      dosage: '10mg',
      frequency: 'QD',
      duration: '30 days'
    });

    const putRes = await request(adminApp).put(`/${rx._id}`).send({
      appointment_id: String(appt._id),
      medication_id: String(med._id),
      dosage: '20mg',
      frequency: 'QD',
      duration: '60 days',
      status: 'completed'
    });
    expect(putRes.status).toBe(200);
    expect(putRes.body.data.dosage).toBe('20mg');

    const delRes = await request(adminApp).delete(`/${rx._id}`);
    expect(delRes.status).toBe(200);
  });
});
