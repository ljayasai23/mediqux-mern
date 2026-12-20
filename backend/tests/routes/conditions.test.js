'use strict';
const request = require('supertest');
const createApp = require('../helpers/createApp');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/mongoMemory');
const { MedicalCondition, Appointment, Patient } = require('../../src/models');
const conditionsRouter = require('../../src/routes/conditions');

const adminApp = createApp(conditionsRouter, { role: 'admin' });

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('Conditions Routes (MongoDB / Mongoose)', () => {
  it('GET / returns conditions with usage_count', async () => {
    await MedicalCondition.create({
      name: 'Hypertension',
      category: 'Cardiovascular',
      icd_code: 'I10',
      severity: 'High'
    });

    const res = await request(adminApp).get('/');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe('Hypertension');
  });

  it('GET /categories/list and /stats/summary return expected structures', async () => {
    await MedicalCondition.create({ name: 'Asthma', category: 'Respiratory', severity: 'Medium', icd_code: 'J45' });
    const catRes = await request(adminApp).get('/categories/list');
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.some(c => c.category === 'Respiratory' && c.count === 1)).toBe(true);

    const statsRes = await request(adminApp).get('/stats/summary');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.total_conditions).toBe(1);
  });

  it('POST / creates condition and rejects duplicate name', async () => {
    const res1 = await request(adminApp).post('/').send({
      name: 'Diabetes',
      category: 'Endocrine',
      icd_code: 'E11',
      severity: 'High'
    });
    expect(res1.status).toBe(201);

    const res2 = await request(adminApp).post('/').send({ name: 'diabetes' });
    expect(res2.status).toBe(400);
  });

  it('PUT /:id updates condition', async () => {
    const cond = await MedicalCondition.create({ name: 'Migraine', category: 'Neurological' });
    const res = await request(adminApp).put(`/${cond._id}`).send({
      name: 'Chronic Migraine',
      category: 'Neurological',
      severity: 'Medium'
    });
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Chronic Migraine');
  });

  it('DELETE /:id blocks deletion if referenced in appointments', async () => {
    const cond = await MedicalCondition.create({ name: 'Hypertension' });
    const pat = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    await Appointment.create({
      patient_id: pat._id,
      appointment_date: new Date(),
      diagnosis: 'Essential Hypertension'
    });

    const blocked = await request(adminApp).delete(`/${cond._id}`);
    expect(blocked.status).toBe(400);

    await Appointment.deleteMany({});
    const ok = await request(adminApp).delete(`/${cond._id}`);
    expect(ok.status).toBe(200);
  });
});
