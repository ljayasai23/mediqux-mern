'use strict';
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../helpers/createApp');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('../helpers/mongoMemory');
const { Doctor, Institution } = require('../../src/models');
const doctorsRouter = require('../../src/routes/doctors');

const adminApp = createApp(doctorsRouter, { role: 'admin' });
const userApp = createApp(doctorsRouter, { role: 'user' });

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('Doctors Routes (MongoDB / Mongoose)', () => {
  it('GET / returns doctors with populated institutions', async () => {
    const inst = await Institution.create({ name: 'City Hospital', type: 'Hospital' });
    await Doctor.create({
      first_name: 'Gregory',
      last_name: 'House',
      specialty: 'Diagnostics',
      institutions: [inst._id]
    });

    const res = await request(adminApp).get('/');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].institutions[0].name).toBe('City Hospital');
  });

  it('GET /institutions/available returns institutions list', async () => {
    await Institution.create({ name: 'Clinic A', type: 'Clinic' });
    const res = await request(adminApp).get('/institutions/available');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it('GET /:id returns 404 for unknown doctor', async () => {
    const res = await request(adminApp).get(`/${new mongoose.Types.ObjectId()}`);
    expect(res.status).toBe(404);
  });

  it('POST / creates doctor for admin', async () => {
    const inst = await Institution.create({ name: 'Hospital X', type: 'Hospital' });
    const res = await request(adminApp).post('/').send({
      first_name: 'James',
      last_name: 'Wilson',
      specialty: 'Oncology',
      institution_ids: [String(inst._id)]
    });
    expect(res.status).toBe(201);
    expect(res.body.data.last_name).toBe('Wilson');
  });

  it('POST / blocks non-admin with 403', async () => {
    const res = await request(userApp).post('/').send({ first_name: 'A', last_name: 'B' });
    expect(res.status).toBe(403);
  });

  it('PUT /:id updates doctor', async () => {
    const doc = await Doctor.create({ first_name: 'A', last_name: 'B' });
    const res = await request(adminApp).put(`/${doc._id}`).send({
      first_name: 'Updated',
      last_name: 'Doctor',
      specialty: 'Cardiology'
    });
    expect(res.status).toBe(200);
    expect(res.body.data.specialty).toBe('Cardiology');
  });

  it('DELETE /:id deletes doctor', async () => {
    const doc = await Doctor.create({ first_name: 'A', last_name: 'B' });
    const res = await request(adminApp).delete(`/${doc._id}`);
    expect(res.status).toBe(200);
  });
});
