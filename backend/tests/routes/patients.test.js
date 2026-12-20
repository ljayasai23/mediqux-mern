'use strict';
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../helpers/createApp');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/mongoMemory');
const { Patient } = require('../../src/models');
const patientsRouter = require('../../src/routes/patients');

const adminApp = createApp(patientsRouter, { role: 'admin' });
const noPatientApp = createApp(patientsRouter, { role: 'patient', patientId: null });

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('Patients Routes (MongoDB / Mongoose)', () => {
  it('GET / returns all patients for admin', async () => {
    await Patient.create({ first_name: 'Alice', last_name: 'Smith', gender: 'Female' });
    const res = await request(adminApp).get('/');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(1);
  });

  it('GET / returns filtered patient for patient user', async () => {
    const p1 = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    await Patient.create({ first_name: 'Bob', last_name: 'Jones' });

    const patientApp = createApp(patientsRouter, { role: 'patient', patientId: String(p1._id) });
    const res = await request(patientApp).get('/');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].first_name).toBe('Alice');
  });

  it('GET / returns empty array when patientFilter is none', async () => {
    await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const res = await request(noPatientApp).get('/');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('GET /:id returns patient with integrity_hash', async () => {
    const p = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const res = await request(adminApp).get(`/${p._id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.first_name).toBe('Alice');
    expect(res.body.data.integrity_hash).toBeDefined();
  });

  it('GET /:id blocks cross-tenant IDOR for patient user', async () => {
    const p1 = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const p2 = await Patient.create({ first_name: 'Bob', last_name: 'Jones' });
    const patientApp = createApp(patientsRouter, { role: 'patient', patientId: String(p1._id) });

    const res = await request(patientApp).get(`/${p2._id}`);
    expect(res.status).toBe(403);
  });

  it('GET /:id returns 404 when not found', async () => {
    const fakeId = new mongoose.Types.ObjectId();
    const res = await request(adminApp).get(`/${fakeId}`);
    expect(res.status).toBe(404);
  });

  it('POST / creates patient for admin/doctor', async () => {
    const res = await request(adminApp).post('/').send({
      first_name: 'Bob',
      last_name: 'Jones',
      date_of_birth: '1990-05-15',
      gender: 'male',
      phone: '555-1234',
      email: 'bob@example.com'
    });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.first_name).toBe('Bob');
  });

  it('PUT /:id updates patient', async () => {
    const p = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const res = await request(adminApp).put(`/${p._id}`).send({
      first_name: 'Alice',
      last_name: 'Updated',
      gender: 'female'
    });
    expect(res.status).toBe(200);
    expect(res.body.data.last_name).toBe('Updated');
  });

  it('DELETE /:id deletes patient for admin', async () => {
    const p = await Patient.create({ first_name: 'Alice', last_name: 'Smith' });
    const res = await request(adminApp).delete(`/${p._id}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
