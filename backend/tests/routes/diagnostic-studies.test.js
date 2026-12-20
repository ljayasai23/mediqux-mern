'use strict';
const request = require('supertest');
const createApp = require('../helpers/createApp');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/mongoMemory');
const { Patient, Doctor, DiagnosticStudy } = require('../../src/models');
const diagnosticStudiesRouter = require('../../src/routes/diagnostic-studies');

const adminApp = createApp(diagnosticStudiesRouter, { role: 'admin' });

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('Diagnostic Studies Routes (MongoDB / Mongoose)', () => {
  it('POST / creates diagnostic study and GET / lists it', async () => {
    const pat = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const doc = await Doctor.create({ first_name: 'Derek', last_name: 'Shepherd', specialty: 'Radiology' });

    const createRes = await request(adminApp).post('/').send({
      patient_id: String(pat._id),
      study_type: 'MRI',
      body_region: 'Brain',
      study_date: new Date().toISOString(),
      ordering_physician_id: String(doc._id),
      findings: 'Normal'
    });
    expect(createRes.status).toBe(201);

    const listRes = await request(adminApp).get('/');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].ordering_physician.last_name).toBe('Shepherd');
  });

  it('GET /stats/summary returns study counts', async () => {
    const pat = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    await DiagnosticStudy.create({
      patient_id: pat._id,
      study_type: 'X-Ray',
      study_date: new Date()
    });

    const res = await request(adminApp).get('/stats/summary');
    expect(res.status).toBe(200);
    expect(res.body.data.total_studies).toBe(1);
  });

  it('GET /:id, PUT /:id, DELETE /:id enforce ownership and work for admin', async () => {
    const p1 = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const p2 = await Patient.create({ first_name: 'Bob', last_name: 'Jones' });
    const study = await DiagnosticStudy.create({
      patient_id: p2._id,
      study_type: 'CT',
      study_date: new Date()
    });

    const patientApp = createApp(diagnosticStudiesRouter, { role: 'patient', patientId: String(p1._id) });
    const forbidden = await request(patientApp).get(`/${study._id}`);
    expect(forbidden.status).toBe(404);

    const putRes = await request(adminApp).put(`/${study._id}`).send({
      patient_id: String(p2._id),
      study_type: 'CT',
      study_date: new Date().toISOString(),
      conclusion: 'Updated conclusion'
    });
    expect(putRes.status).toBe(200);
    expect(putRes.body.data.conclusion).toBe('Updated conclusion');

    const delRes = await request(adminApp).delete(`/${study._id}`);
    expect(delRes.status).toBe(200);
  });
});
