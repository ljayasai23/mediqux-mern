'use strict';
const request = require('supertest');
const express = require('express');
const jwt = require('jsonwebtoken');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/mongoMemory');
const { User, Patient, TestResult, LabValue, LabPanel } = require('../../src/models');
const testResultsRouter = require('../../src/routes/test-results');

const app = express();
app.use(express.json());
app.use('/api/test-results', testResultsRouter);

let adminToken;
let adminUser;

beforeAll(async () => {
  await connectTestDB();
});

beforeEach(async () => {
  adminUser = await User.create({
    username: 'admin',
    email: 'admin@mediqux.org',
    password_hash: 'hash',
    role: 'admin',
    is_active: true
  });
  adminToken = jwt.sign(
    { userId: String(adminUser._id), username: 'admin', role: 'admin' },
    process.env.JWT_SECRET
  );
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('Test Results Routes (MongoDB / Mongoose)', () => {
  it('generatePdfFilename formats filenames cleanly', () => {
    const name = testResultsRouter.generatePdfFilename('Complete Blood Count', '2024-03-01', 'Alice', 'Smith');
    expect(name).toBe('complete_blood_count_2024-03-01_alice_smith.pdf');
  });

  it('POST /panels and GET /panels manage lab panels and parameters', async () => {
    const createRes = await request(app).post('/api/test-results/panels').send({
      name: 'Lipid Panel',
      category: 'Blood',
      parameters: [{ parameter_name: 'Total Cholesterol', unit: 'mg/dL', reference_max: 200 }]
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.panel.name).toBe('Lipid Panel');

    const listRes = await request(app).get('/api/test-results/panels');
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(1);
    expect(listRes.body[0].parameter_count).toBe(1);
  });

  it('POST / creates test result with lab values and GET / retrieves them', async () => {
    const pat = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });

    const createRes = await request(app)
      .post('/api/test-results')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        patient_id: String(pat._id),
        test_name: 'HbA1c',
        test_type: 'Blood',
        test_date: '2024-03-01',
        lab_values: [{ parameter_name: 'HbA1c', value: 6.8, unit: '%', status: 'High' }]
      });

    expect(createRes.status).toBe(201);

    const listRes = await request(app)
      .get('/api/test-results')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].lab_values).toHaveLength(1);
    expect(listRes.body.data[0].lab_values[0].value).toBe(6.8);
  });

  it('POST /:id/lab-values replaces lab values and GET /:id/lab-values returns them', async () => {
    const pat = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const tr = await TestResult.create({
      patient_id: pat._id,
      test_name: 'CMP',
      test_type: 'Blood',
      test_date: new Date('2024-03-01')
    });

    const addRes = await request(app)
      .post(`/api/test-results/${tr._id}/lab-values`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        lab_values: [{ parameter_name: 'Glucose', value: 118, unit: 'mg/dL', status: 'high' }]
      });
    expect(addRes.status).toBe(200);
    expect(addRes.body.count).toBe(1);

    const getRes = await request(app)
      .get(`/api/test-results/${tr._id}/lab-values`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data).toHaveLength(1);
  });

  it('DELETE /:id deletes test result and its lab values', async () => {
    const pat = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const tr = await TestResult.create({
      patient_id: pat._id,
      test_name: 'CMP',
      test_type: 'Blood',
      test_date: new Date()
    });
    await LabValue.create({ test_result_id: tr._id, parameter_name: 'Sodium', value: 140 });

    const delRes = await request(app)
      .delete(`/api/test-results/${tr._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(await LabValue.countDocuments({ test_result_id: tr._id })).toBe(0);
  });
});
