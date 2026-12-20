'use strict';
const request = require('supertest');
const createApp = require('../helpers/createApp');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/mongoMemory');
const { Institution, Doctor } = require('../../src/models');
const institutionsRouter = require('../../src/routes/institutions');

const adminApp = createApp(institutionsRouter, { role: 'admin' });

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('Institutions Routes (MongoDB / Mongoose)', () => {
  it('GET / returns institutions with doctor_count', async () => {
    const inst = await Institution.create({ name: 'General Hospital', type: 'Hospital' });
    await Doctor.create({ first_name: 'Gregory', last_name: 'House', institutions: [inst._id] });

    const res = await request(adminApp).get('/');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].doctor_count).toBe(1);
  });

  it('GET /:id returns institution with associated doctors', async () => {
    const inst = await Institution.create({ name: 'General Hospital', type: 'Hospital' });
    await Doctor.create({ first_name: 'Gregory', last_name: 'House', institutions: [inst._id] });

    const res = await request(adminApp).get(`/${inst._id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.doctors).toHaveLength(1);
  });

  it('POST / creates institution', async () => {
    const res = await request(adminApp).post('/').send({
      name: 'New Clinic',
      type: 'Clinic',
      phone: '555-0100'
    });
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('New Clinic');
  });

  it('PUT /:id updates institution', async () => {
    const inst = await Institution.create({ name: 'Old Name', type: 'Hospital' });
    const res = await request(adminApp).put(`/${inst._id}`).send({
      name: 'New Name',
      type: 'Clinic'
    });
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('New Name');
  });

  it('DELETE /:id prevents deletion when doctors are associated', async () => {
    const inst = await Institution.create({ name: 'Busy Hospital', type: 'Hospital' });
    await Doctor.create({ first_name: 'Doc', last_name: 'One', institutions: [inst._id] });

    const res = await request(adminApp).delete(`/${inst._id}`);
    expect(res.status).toBe(400);
  });

  it('DELETE /:id deletes unlinked institution', async () => {
    const inst = await Institution.create({ name: 'Empty Clinic', type: 'Clinic' });
    const res = await request(adminApp).delete(`/${inst._id}`);
    expect(res.status).toBe(200);
  });

  it('GET /types/available returns sorted institution types', async () => {
    const res = await request(adminApp).get('/types/available');
    expect(res.status).toBe(200);
    expect(res.body.data).toContain('Hospital');
  });
});
