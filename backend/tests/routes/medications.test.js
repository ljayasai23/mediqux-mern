'use strict';
const request = require('supertest');
const createApp = require('../helpers/createApp');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/mongoMemory');
const { Medication, Prescription, Appointment, Patient } = require('../../src/models');
const medicationsRouter = require('../../src/routes/medications');

const adminApp = createApp(medicationsRouter, { role: 'admin' });

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('Medications Routes (MongoDB / Mongoose)', () => {
  it('GET / returns medications with usage counts', async () => {
    await Medication.create({
      name: 'Metformin',
      generic_name: 'Metformin HCl',
      dosage_forms: ['Tablet'],
      strengths: ['500mg', '850mg'],
      manufacturer: 'BMS'
    });

    const res = await request(adminApp).get('/');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe('Metformin');
  });

  it('GET /forms/available, /manufacturers/list, /stats/summary work', async () => {
    await Medication.create({
      name: 'Lisinopril',
      generic_name: 'Lisinopril',
      dosage_forms: ['Tablet', 'Solution'],
      manufacturer: 'AstraZeneca'
    });

    const forms = await request(adminApp).get('/forms/available');
    expect(forms.status).toBe(200);
    expect(forms.body.data).toContain('Tablet');

    const mfgs = await request(adminApp).get('/manufacturers/list');
    expect(mfgs.status).toBe(200);
    expect(mfgs.body.data[0].manufacturer).toBe('AstraZeneca');

    const stats = await request(adminApp).get('/stats/summary');
    expect(stats.status).toBe(200);
    expect(stats.body.data.total_medications).toBe(1);
  });

  it('POST / creates medication and rejects duplicate name', async () => {
    const res1 = await request(adminApp).post('/').send({
      name: 'Atorvastatin',
      generic_name: 'Atorvastatin Calcium',
      dosage_forms: ['Tablet'],
      strengths: ['20mg'],
      manufacturer: 'Pfizer'
    });
    expect(res1.status).toBe(201);

    const res2 = await request(adminApp).post('/').send({ name: 'atorvastatin' });
    expect(res2.status).toBe(400);
  });

  it('PUT /:id updates medication', async () => {
    const med = await Medication.create({ name: 'Aspirin' });
    const res = await request(adminApp).put(`/${med._id}`).send({
      name: 'Aspirin EC',
      manufacturer: 'Bayer'
    });
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Aspirin EC');
  });

  it('DELETE /:id blocks deletion if referenced in prescriptions', async () => {
    const med = await Medication.create({ name: 'Amoxicillin' });
    const pat = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const appt = await Appointment.create({ patient_id: pat._id, appointment_date: new Date() });
    await Prescription.create({
      appointment_id: appt._id,
      medication_id: med._id,
      dosage: '500mg',
      frequency: 'TID',
      duration: '7 days'
    });

    const blocked = await request(adminApp).delete(`/${med._id}`);
    expect(blocked.status).toBe(400);

    await Prescription.deleteMany({});
    const ok = await request(adminApp).delete(`/${med._id}`);
    expect(ok.status).toBe(200);
  });
});
